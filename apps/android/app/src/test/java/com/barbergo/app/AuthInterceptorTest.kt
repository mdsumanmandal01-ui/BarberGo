package com.barbergo.app.data.remote

import com.barbergo.app.data.security.CryptoEngine
import com.barbergo.app.data.security.SecureSessionStore
import com.barbergo.app.domain.model.AuthSession
import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

private class PassthroughTestCrypto : CryptoEngine {
    override fun encrypt(plaintext: ByteArray): ByteArray = plaintext
    override fun decrypt(ivAndCiphertext: ByteArray): ByteArray = ivAndCiphertext
}

class AuthInterceptorTest {
    @get:Rule
    val tempFolder = TemporaryFolder()

    private lateinit var server: MockWebServer

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun attachesMobileHeaderAndBearerTokenAndClearsOn401() = runTest {
        val store = SecureSessionStore(tempFolder.newFile("auth.bin"), PassthroughTestCrypto()) { 1000L }
        store.saveSession(
            AuthSession(
                token = "mobile-token-xyz",
                expiresAtEpochMs = 60_000L,
                userEmail = "user@barbergo.test",
            ),
        )

        var unauthorizedCalled = false
        val api = NetworkClientFactory.create(
            baseUrl = server.url("/api/v1/").toString(),
            sessionStore = store,
            onUnauthorized = { unauthorizedCalled = true },
        )

        server.enqueue(
            MockResponse()
                .setResponseCode(200)
                .setBody("""{"items":[]}"""),
        )

        val res = api.getProjects()
        assertTrue(res.items.isEmpty())

        val recorded = server.takeRequest()
        assertEquals("mobile", recorded.getHeader("x-client-type"))
        assertEquals("Bearer mobile-token-xyz", recorded.getHeader("Authorization"))

        // Now simulate 401 -> session cleared and callback fired
        server.enqueue(MockResponse().setResponseCode(401).setBody("""{"error":{"message":"Expired"}}"""))
        try {
            api.getProjects()
        } catch (_: Exception) {
        }

        assertTrue(unauthorizedCalled)
        assertNull(store.getValidToken())
    }
}
