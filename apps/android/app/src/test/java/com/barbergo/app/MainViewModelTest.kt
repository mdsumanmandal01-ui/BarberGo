package com.barbergo.app

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.barbergo.app.data.local.BarberGoDatabase
import com.barbergo.app.data.network.ConnectivityObserver
import com.barbergo.app.data.remote.NetworkClientFactory
import com.barbergo.app.data.repository.BarberGoRepository
import com.barbergo.app.data.security.CryptoEngine
import com.barbergo.app.data.security.SecureSessionStore
import com.barbergo.app.ui.state.MainTab
import com.barbergo.app.ui.state.MainViewModel
import com.barbergo.app.ui.state.UiState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

private class VmTestCrypto : CryptoEngine {
    override fun encrypt(plaintext: ByteArray): ByteArray = plaintext
    override fun decrypt(ivAndCiphertext: ByteArray): ByteArray = ivAndCiphertext
}

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
class MainViewModelTest {
    @get:Rule
    val tempFolder = TemporaryFolder()

    private val testDispatcher = StandardTestDispatcher()
    private lateinit var server: MockWebServer
    private lateinit var db: BarberGoDatabase

    @Before
    fun setUp() {
        Dispatchers.setMain(testDispatcher)
        server = MockWebServer()
        server.start()
        db = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            BarberGoDatabase::class.java,
        ).allowMainThreadQueries().build()
    }

    @After
    fun tearDown() {
        db.close()
        server.shutdown()
        Dispatchers.resetMain()
    }

    @Test
    fun authenticatesLoadsOverviewAndNavigatesToLogs() = runTest {
        val store = SecureSessionStore(tempFolder.newFile("vm_sess.bin"), VmTestCrypto())
        val api = NetworkClientFactory.create(server.url("/api/v1/").toString(), store)
        val repo = BarberGoRepository({ api }, store, db)
        val connectivity = ConnectivityObserver(ApplicationProvider.getApplicationContext())

        val vm = MainViewModel(repo, connectivity, server.url("/api/v1/").toString())
        advanceUntilIdle()

        // Enqueue login -> projects -> overview -> logs
        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """{"user":{"id":"u1","email":"a@b.com","name":"Alice","accountId":"acc1","accountName":"Org","createdAt":"2026-01-01T00:00:00Z"},"sessionToken":"tok-abc","expiresAt":"2099-01-01T00:00:00Z"}""",
            ),
        )
        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """{"items":[{"id":"p1","name":"API","slug":"api","environment":"production","retentionDays":90,"role":"owner","createdAt":"2026-01-01","updatedAt":"2026-01-01"}]}""",
            ),
        )
        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """{"summary":{"openCrashes":2,"fatalCrashes":1,"totalLogs24h":50,"errorLogs24h":3,"loginSuccess24h":10,"loginFailure24h":1},"recentCrashes":[],"recentLogins":[]}""",
            ),
        )

        vm.login("a@b.com", "password1234", server.url("/api/v1/").toString())
        advanceUntilIdle()

        val stateAfterLogin = vm.uiState.value
        assertNotNull(stateAfterLogin.user)
        assertEquals("API", stateAfterLogin.activeProject?.name)
        assertTrue(stateAfterLogin.overviewState is UiState.Success)

        server.enqueue(
            MockResponse().setResponseCode(200).setBody(
                """{"items":[{"id":"l1","projectId":"p1","level":"info","message":"Started","service":"api","environment":"production","context":{},"timestamp":"2026-01-01"}],"pagination":{"page":1,"pageSize":25,"total":1,"totalPages":1}}""",
            ),
        )

        vm.selectTab(MainTab.LOGS)
        advanceUntilIdle()

        val stateAfterTab = vm.uiState.value
        assertEquals(MainTab.LOGS, stateAfterTab.currentTab)
        assertTrue(stateAfterTab.logsState is UiState.Success)
    }
}
