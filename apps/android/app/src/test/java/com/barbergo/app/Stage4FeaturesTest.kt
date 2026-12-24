package com.barbergo.app

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.barbergo.app.data.local.BarberGoDatabase
import com.barbergo.app.data.notifications.CrashNotificationPreferences
import com.barbergo.app.data.remote.NetworkClientFactory
import com.barbergo.app.data.repository.BarberGoRepository
import com.barbergo.app.data.security.CryptoEngine
import com.barbergo.app.data.security.SecureSessionStore
import com.barbergo.app.domain.model.AuthSession
import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

private class Stage4TestCrypto : CryptoEngine {
    override fun encrypt(plaintext: ByteArray): ByteArray = plaintext
    override fun decrypt(ivAndCiphertext: ByteArray): ByteArray = ivAndCiphertext
}

@RunWith(RobolectricTestRunner::class)
class Stage4FeaturesTest {
    @get:Rule
    val tempFolder = TemporaryFolder()

    private lateinit var server: MockWebServer
    private lateinit var db: BarberGoDatabase
    private lateinit var repository: BarberGoRepository

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        db = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            BarberGoDatabase::class.java,
        ).allowMainThreadQueries().build()
        val store = SecureSessionStore(tempFolder.newFile("s4.bin"), Stage4TestCrypto())
        store.saveSession(
            AuthSession(
                token = "valid-stage4-token",
                expiresAtEpochMs = System.currentTimeMillis() + 60_000L,
                userEmail = "owner@barbergo.test",
            ),
        )
        val api = NetworkClientFactory.create(server.url("/api/v1/").toString(), store)
        repository = BarberGoRepository({ api }, store, db)
    }

    @After
    fun tearDown() {
        db.close()
        server.shutdown()
    }

    @Test
    fun managesApiKeysMembersAlertsAndPurge() = runTest {
        // Create & rotate API key (rawKey returned once, never cached in Room)
        server.enqueue(
            MockResponse().setResponseCode(201).setBody(
                """{"apiKey":{"id":"k1","name":"Android SDK","keyPrefix":"bg_live_abc","createdAt":"2026-01-01"},"rawKey":"bg_live_abc_secret_once"}""",
            ),
        )
        val (keyInfo, rawKey) = repository.createApiKey("p1", "Android SDK")
        assertEquals("k1", keyInfo.id)
        assertEquals("bg_live_abc_secret_once", rawKey)

        // Add member
        server.enqueue(MockResponse().setResponseCode(201).setBody("""{"success":true}"""))
        repository.addMember("p1", "dev@barbergo.test", "member")

        // Create & toggle alert
        server.enqueue(MockResponse().setResponseCode(201).setBody("""{"success":true}"""))
        repository.createAlert("p1", "Crash Spike", "crash_spike", 5, 15, "webhook", "https://hooks.example.com/bg")

        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"success":true}"""))
        repository.toggleAlert("p1", "al1", false)

        // Purge expired data
        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """{"purged":{"crashesDeleted":2,"logsDeleted":10,"loginEventsDeleted":1},"olderThanDays":90}""",
            ),
        )
        val purgeRes = repository.purgeProjectData("p1")
        assertEquals(2, purgeRes.purged.crashesDeleted)
        assertEquals(10, purgeRes.purged.logsDeleted)
    }

    @Test
    fun deduplicatesFatalCrashNotifications() {
        val context: Context = ApplicationProvider.getApplicationContext()
        assertTrue(CrashNotificationPreferences.shouldNotifyForCrash(context, "crash_101"))
        assertFalse(CrashNotificationPreferences.shouldNotifyForCrash(context, "crash_101"))
        assertTrue(CrashNotificationPreferences.shouldNotifyForCrash(context, "crash_102"))
    }
}
