package com.barbergo.app.domain.model

data class User(
    val id: String,
    val email: String,
    val name: String,
    val accountId: String,
    val accountName: String,
    val createdAt: String,
)

data class AuthSession(
    val token: String,
    val expiresAtEpochMs: Long,
    val userEmail: String,
)

data class Project(
    val id: String,
    val name: String,
    val slug: String,
    val environment: String,
    val retentionDays: Int,
    val role: String,
    val createdAt: String,
    val updatedAt: String,
)

data class CrashReport(
    val id: String,
    val projectId: String,
    val errorType: String,
    val message: String,
    val stackTrace: String?,
    val severity: String,
    val status: String,
    val release: String?,
    val environment: String,
    val occurrenceCount: Int,
    val contextJson: String,
    val occurredAt: String,
    val lastSeenAt: String,
)

data class ApplicationLog(
    val id: String,
    val projectId: String,
    val level: String,
    val message: String,
    val service: String?,
    val environment: String,
    val traceId: String?,
    val requestId: String?,
    val contextJson: String,
    val timestamp: String,
)

data class LoginAuditEvent(
    val id: String,
    val projectId: String,
    val outcome: String,
    val actorIdentifier: String,
    val authMethod: String,
    val ipAddress: String?,
    val failureReason: String?,
    val environment: String,
    val occurredAt: String,
)

data class OverviewSummary(
    val openCrashes: Int,
    val fatalCrashes: Int,
    val totalLogs24h: Int,
    val errorLogs24h: Int,
    val loginSuccess24h: Int,
    val loginFailure24h: Int,
)

data class ApiKeyInfo(
    val id: String,
    val name: String,
    val keyPrefix: String,
    val lastUsedAt: String?,
    val expiresAt: String?,
    val revokedAt: String?,
    val createdAt: String,
)

data class ProjectMember(
    val id: String,
    val userId: String,
    val email: String,
    val name: String,
    val role: String,
    val createdAt: String,
)

data class AlertRule(
    val id: String,
    val projectId: String,
    val name: String,
    val eventType: String,
    val thresholdCount: Int,
    val windowMinutes: Int,
    val channel: String,
    val target: String,
    val enabled: Boolean,
    val lastTriggeredAt: String?,
)
