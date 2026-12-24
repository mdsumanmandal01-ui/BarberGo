package com.barbergo.app.data.security

import com.barbergo.app.domain.model.AuthSession
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File

@Serializable
private data class StoredSessionPayload(
    val token: String,
    val expiresAtEpochMs: Long,
    val userEmail: String,
    val activeProjectId: String? = null,
    val apiBaseUrl: String? = null,
)

class SecureSessionStore(
    private val storageFile: File,
    private val cryptoEngine: CryptoEngine,
    private val clockMs: () -> Long = { System.currentTimeMillis() },
) {
    private val json = Json { ignoreUnknownKeys = true }

    @Synchronized
    fun saveSession(session: AuthSession) {
        val current = readPayloadOrNull()
        val updated = StoredSessionPayload(
            token = session.token,
            expiresAtEpochMs = session.expiresAtEpochMs,
            userEmail = session.userEmail,
            activeProjectId = current?.activeProjectId,
            apiBaseUrl = current?.apiBaseUrl,
        )
        writePayload(updated)
    }

    @Synchronized
    fun getValidToken(): String? {
        val payload = readPayloadOrNull() ?: return null
        if (payload.token.isBlank()) return null
        if (payload.expiresAtEpochMs <= clockMs()) {
            clearSession()
            return null
        }
        return payload.token
    }

    @Synchronized
    fun getSession(): AuthSession? {
        val payload = readPayloadOrNull() ?: return null
        if (payload.token.isBlank() || payload.expiresAtEpochMs <= clockMs()) {
            clearSession()
            return null
        }
        return AuthSession(
            token = payload.token,
            expiresAtEpochMs = payload.expiresAtEpochMs,
            userEmail = payload.userEmail,
        )
    }

    @Synchronized
    fun saveActiveProjectId(projectId: String?) {
        val current = readPayloadOrNull() ?: return
        writePayload(current.copy(activeProjectId = projectId))
    }

    @Synchronized
    fun getActiveProjectId(): String? = readPayloadOrNull()?.activeProjectId

    @Synchronized
    fun saveApiBaseUrl(url: String) {
        val current = readPayloadOrNull()
        val next = current?.copy(apiBaseUrl = url) ?: StoredSessionPayload(
            token = "",
            expiresAtEpochMs = 0L,
            userEmail = "",
            apiBaseUrl = url,
        )
        writePayload(next)
    }

    @Synchronized
    fun getApiBaseUrl(): String? = readPayloadOrNull()?.apiBaseUrl

    @Synchronized
    fun clearSession() {
        val current = readPayloadOrNull()
        if (current?.apiBaseUrl != null) {
            writePayload(
                StoredSessionPayload(
                    token = "",
                    expiresAtEpochMs = 0L,
                    userEmail = "",
                    activeProjectId = null,
                    apiBaseUrl = current.apiBaseUrl,
                ),
            )
        } else if (storageFile.exists()) {
            storageFile.delete()
        }
    }

    private fun readPayloadOrNull(): StoredSessionPayload? {
        if (!storageFile.exists()) return null
        return try {
            val encrypted = storageFile.readBytes()
            val decrypted = cryptoEngine.decrypt(encrypted)
            json.decodeFromString<StoredSessionPayload>(decrypted.decodeToString())
        } catch (_: Exception) {
            null
        }
    }

    private fun writePayload(payload: StoredSessionPayload) {
        storageFile.parentFile?.mkdirs()
        val raw = json.encodeToString(payload).encodeToByteArray()
        val encrypted = cryptoEngine.encrypt(raw)
        storageFile.writeBytes(encrypted)
    }
}
