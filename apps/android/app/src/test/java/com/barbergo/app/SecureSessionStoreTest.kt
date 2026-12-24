package com.barbergo.app.data.security

import com.barbergo.app.domain.model.AuthSession
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private class JvmAesGcmCryptoEngine : CryptoEngine {
    private val key: SecretKey = KeyGenerator.getInstance("AES").apply {
        init(256, SecureRandom())
    }.generateKey()

    override fun encrypt(plaintext: ByteArray): ByteArray {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key)
        val iv = cipher.iv
        val ciphertext = cipher.doFinal(plaintext)
        return ByteArray(1 + iv.size + ciphertext.size).apply {
            this[0] = iv.size.toByte()
            System.arraycopy(iv, 0, this, 1, iv.size)
            System.arraycopy(ciphertext, 0, this, 1 + iv.size, ciphertext.size)
        }
    }

    override fun decrypt(ivAndCiphertext: ByteArray): ByteArray {
        val ivLen = ivAndCiphertext[0].toInt() and 0xFF
        val iv = ivAndCiphertext.copyOfRange(1, 1 + ivLen)
        val ciphertext = ivAndCiphertext.copyOfRange(1 + ivLen, ivAndCiphertext.size)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv))
        return cipher.doFinal(ciphertext)
    }
}

class SecureSessionStoreTest {
    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun encryptsPersistsAndReadsValidSession() {
        var nowMs = 1_000_000L
        val file = tempFolder.newFile("session.bin")
        val store = SecureSessionStore(file, JvmAesGcmCryptoEngine()) { nowMs }

        store.saveApiBaseUrl("https://api.barbergo.test/api/v1/")
        store.saveSession(
            AuthSession(
                token = "secret-mobile-token-abc123",
                expiresAtEpochMs = nowMs + 60_000L,
                userEmail = "owner@barbergo.test",
            ),
        )

        // Ensure raw token is NOT stored in plaintext on disk
        val rawBytesText = file.readBytes().toString(Charsets.UTF_8)
        assertFalse(rawBytesText.contains("secret-mobile-token-abc123"))

        assertEquals("secret-mobile-token-abc123", store.getValidToken())
        val loaded = store.getSession()
        assertNotNull(loaded)
        assertEquals("owner@barbergo.test", loaded?.userEmail)
    }

    @Test
    fun rejectsAndClearsExpiredSessionWhileKeepingApiUrl() {
        var nowMs = 1_000_000L
        val file = tempFolder.newFile("session_exp.bin")
        val store = SecureSessionStore(file, JvmAesGcmCryptoEngine()) { nowMs }

        store.saveApiBaseUrl("https://staging.barbergo.test/api/v1/")
        store.saveSession(
            AuthSession(
                token = "ephemeral-token",
                expiresAtEpochMs = nowMs + 10_000L,
                userEmail = "dev@barbergo.test",
            ),
        )

        nowMs += 20_000L
        assertNull(store.getValidToken())
        assertNull(store.getSession())
        assertEquals("https://staging.barbergo.test/api/v1/", store.getApiBaseUrl())
    }
}
