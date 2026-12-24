package com.barbergo.app

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.barbergo.app.data.local.BarberGoDatabase
import com.barbergo.app.data.remote.NetworkClientFactory
import com.barbergo.app.data.repository.BarberGoRepository
import com.barbergo.app.data.security.CryptoEngine
import com.barbergo.app.data.security.SecureSessionStore
import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

private class RepoTestCrypto : CryptoEngine {
    override fun encrypt(plaintext: ByteArray): ByteArray = plaintext
    override fun decrypt(ivAndCiphertext: ByteArray): ByteArray = ivAndCiphertext
}

@RunWith(RobolectricTestRunner::class)
class BarberGoRepositoryTest {
    @get:Rule
    val tempFolder = TemporaryFolder()

    private lateinit var server: MockWebServer
    private lateinit var db: BarberGoDatabase
    private lateinit var sessionStore: SecureSessionStore
    private lateinit var repository: BarberGoRepository

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        db = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            BarberGoDatabase::class.java,
        ).allowMainThreadQueries().build()
        sessionStore = SecureSessionStore(tempFolder.newFile("repo_sess.bin"), RepoTestCrypto())
        val api = NetworkClientFactory.create(server.url("/api/v1/").toString(), sessionStore)
        repository = BarberGoRepository({ api }, sessionStore, db)
    }

    @After
    fun tearDown() {
        db.close()
        server.shutdown()
    }

    @Test
    fun logsInCachesDataAndFallsBackOffline() = runTest {
        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """
                {
                  "user": {"id":"u1","email":"owner@barbergo.test","name":"Owner","accountId":"a1","accountName":"Acme","createdAt":"2026-01-01T00:00:00Z"},
                  "sessionToken": "tok-1234567890",
                  "expiresAt": "2099-01-01T00:00:00Z"
                }
                """.trimIndent(),
            ),
        )
        val user = repository.login("owner@barbergo.test", "secret123456")
        assertEquals("owner@barbergo.test", user.email)
        assertTrue(repository.hasValidSession())

        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """
                {
                  "items": [
                    {"id":"p1","name":"Checkout","slug":"checkout","environment":"production","retentionDays":90,"role":"owner","createdAt":"2026-01-01","updatedAt":"2026-01-01"}
                  ]
                }
                """.trimIndent(),
            ),
        )
        val (projects, fromCacheOnline) = repository.loadProjects(isOnline = true)
        assertFalse(fromCacheOnline)
        assertEquals(1, projects.size)

        // Offline fallback reads from Room
        val (cachedProjects, fromCacheOffline) = repository.loadProjects(isOnline = false)
        assertTrue(fromCacheOffline)
        assertEquals("Checkout", cachedProjects.first().name)

        // Crashes online -> cached -> offline
        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """
                {
                  "items": [
                    {"id":"c1","projectId":"p1","errorType":"TypeError","message":"Null id","severity":"fatal","status":"open","environment":"production","occurrenceCount":4,"context":{},"occurredAt":"2026-01-01","lastSeenAt":"2026-01-01"}
                  ],
                  "pagination": {"page":1,"pageSize":25,"total":1,"totalPages":1}
                }
                """.trimIndent(),
            ),
        )
        val crashesOnline = repository.loadCrashes("p1", isOnline = true)
        assertEquals(1, crashesOnline.items.size)
        val crashesOffline = repository.loadCrashes("p1", isOnline = false)
        assertTrue(crashesOffline.fromCache)
        assertEquals("TypeError", crashesOffline.items.first().errorType)

        // Logout clears token & Room cache
        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"success":true}"""))
        repository.logout()
        assertFalse(repository.hasValidSession())
        assertNull(sessionStore.getValidToken())
        assertTrue(repository.loadProjects(isOnline = false).first.isEmpty())
    }
}
