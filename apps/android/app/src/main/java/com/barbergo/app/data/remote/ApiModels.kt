package com.barbergo.app.data.remote

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

@Serializable
data class LoginRequest(val email: String, val password: String)

@Serializable
data class RegisterRequest(
    val email: String,
    val password: String,
    val name: String,
    val accountName: String? = null,
)

@Serializable
data class UserDto(
    val id: String,
    val email: String,
    val name: String,
    val accountId: String,
    val accountName: String,
    val createdAt: String,
)

@Serializable
data class AuthResponseDto(
    val user: UserDto,
    val sessionToken: String? = null,
    val expiresAt: String? = null,
)

@Serializable
data class ProjectDto(
    val id: String,
    val name: String,
    val slug: String,
    val environment: String,
    val retentionDays: Int,
    val role: String,
    val createdAt: String,
    val updatedAt: String,
)

@Serializable
data class ProjectsListResponse(val items: List<ProjectDto>)

@Serializable
data class CreateProjectRequest(
    val name: String,
    val environment: String = "production",
    val retentionDays: Int = 90,
)

@Serializable
data class ProjectResponse(val project: ProjectDto)

@Serializable
data class OverviewSummaryDto(
    val openCrashes: Int,
    val fatalCrashes: Int,
    val totalLogs24h: Int,
    val errorLogs24h: Int,
    val loginSuccess24h: Int,
    val loginFailure24h: Int,
)

@Serializable
data class CrashReportDto(
    val id: String,
    val projectId: String,
    val errorType: String,
    val message: String,
    val stackTrace: String? = null,
    val severity: String,
    val status: String,
    val release: String? = null,
    val environment: String,
    val occurrenceCount: Int,
    val context: JsonObject = JsonObject(emptyMap()),
    val occurredAt: String,
    val lastSeenAt: String,
)

@Serializable
data class ApplicationLogDto(
    val id: String,
    val projectId: String,
    val level: String,
    val message: String,
    val service: String? = null,
    val environment: String,
    val traceId: String? = null,
    val requestId: String? = null,
    val context: JsonObject = JsonObject(emptyMap()),
    val timestamp: String,
)

@Serializable
data class LoginAuditEventDto(
    val id: String,
    val projectId: String,
    val outcome: String,
    val actorIdentifier: String,
    val authMethod: String,
    val ipAddress: String? = null,
    val failureReason: String? = null,
    val environment: String,
    val occurredAt: String,
)

@Serializable
data class OverviewResponse(
    val summary: OverviewSummaryDto,
    val recentCrashes: List<CrashReportDto> = emptyList(),
    val recentLogins: List<LoginAuditEventDto> = emptyList(),
)

@Serializable
data class PaginationDto(
    val page: Int,
    val pageSize: Int,
    val total: Int,
    val totalPages: Int,
)

@Serializable
data class PaginatedCrashesResponse(
    val items: List<CrashReportDto>,
    val pagination: PaginationDto,
)

@Serializable
data class PaginatedLogsResponse(
    val items: List<ApplicationLogDto>,
    val pagination: PaginationDto,
)

@Serializable
data class PaginatedLoginEventsResponse(
    val items: List<LoginAuditEventDto>,
    val pagination: PaginationDto,
)

@Serializable
data class UpdateCrashStatusRequest(val status: String)

@Serializable
data class CrashResponse(val crash: CrashReportDto)

@Serializable
data class ApiKeyDto(
    val id: String,
    val name: String,
    val keyPrefix: String,
    val lastUsedAt: String? = null,
    val expiresAt: String? = null,
    val revokedAt: String? = null,
    val createdAt: String,
)

@Serializable
data class ApiKeysListResponse(val items: List<ApiKeyDto>)

@Serializable
data class CreateApiKeyRequest(val name: String)

@Serializable
data class CreateApiKeyResponse(val apiKey: ApiKeyDto, val rawKey: String)

@Serializable
data class ProjectMemberDto(
    val id: String,
    val userId: String,
    val email: String,
    val name: String,
    val role: String,
    val createdAt: String,
)

@Serializable
data class MembersListResponse(val items: List<ProjectMemberDto>)

@Serializable
data class AddMemberRequest(val email: String, val role: String)

@Serializable
data class AlertRuleDto(
    val id: String,
    val projectId: String,
    val name: String,
    val eventType: String,
    val thresholdCount: Int,
    val windowMinutes: Int,
    val channel: String,
    val target: String,
    val enabled: Boolean,
    val lastTriggeredAt: String? = null,
)

@Serializable
data class AlertsListResponse(val items: List<AlertRuleDto>)

@Serializable
data class CreateAlertRuleRequest(
    val name: String,
    val eventType: String,
    val thresholdCount: Int,
    val windowMinutes: Int,
    val channel: String,
    val target: String,
    val enabled: Boolean = true,
)

@Serializable
data class ToggleAlertRequest(val enabled: Boolean)

@Serializable
data class SuccessResponse(val success: Boolean = true)

@Serializable
data class UpdateProfileRequest(val name: String)

@Serializable
data class UpdateProjectRequest(
    val name: String? = null,
    val environment: String? = null,
    val retentionDays: Int? = null,
)

@Serializable
data class PurgeSummaryDto(
    val crashesDeleted: Int = 0,
    val logsDeleted: Int = 0,
    val loginEventsDeleted: Int = 0,
)

@Serializable
data class PurgeResponse(
    val purged: PurgeSummaryDto,
    val olderThanDays: Int,
)
