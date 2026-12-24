package com.barbergo.app.data.repository

import com.barbergo.app.data.local.ApplicationLogEntity
import com.barbergo.app.data.local.BarberGoDatabase
import com.barbergo.app.data.local.CrashReportEntity
import com.barbergo.app.data.local.LoginEventEntity
import com.barbergo.app.data.local.ProjectEntity
import com.barbergo.app.data.remote.AddMemberRequest
import com.barbergo.app.data.remote.AlertRuleDto
import com.barbergo.app.data.remote.ApiKeyDto
import com.barbergo.app.data.remote.ApplicationLogDto
import com.barbergo.app.data.remote.BarberGoApiService
import com.barbergo.app.data.remote.CrashReportDto
import com.barbergo.app.data.remote.CreateAlertRuleRequest
import com.barbergo.app.data.remote.CreateApiKeyRequest
import com.barbergo.app.data.remote.CreateProjectRequest
import com.barbergo.app.data.remote.LoginAuditEventDto
import com.barbergo.app.data.remote.LoginRequest
import com.barbergo.app.data.remote.ProjectDto
import com.barbergo.app.data.remote.ProjectMemberDto
import com.barbergo.app.data.remote.PurgeResponse
import com.barbergo.app.data.remote.RegisterRequest
import com.barbergo.app.data.remote.ToggleAlertRequest
import com.barbergo.app.data.remote.UpdateCrashStatusRequest
import com.barbergo.app.data.remote.UpdateProfileRequest
import com.barbergo.app.data.remote.UpdateProjectRequest
import com.barbergo.app.data.security.SecureSessionStore
import com.barbergo.app.domain.model.AlertRule
import com.barbergo.app.domain.model.ApiKeyInfo
import com.barbergo.app.domain.model.ApplicationLog
import com.barbergo.app.domain.model.AuthSession
import com.barbergo.app.domain.model.CrashReport
import com.barbergo.app.domain.model.LoginAuditEvent
import com.barbergo.app.domain.model.OverviewSummary
import com.barbergo.app.domain.model.Project
import com.barbergo.app.domain.model.ProjectMember
import com.barbergo.app.domain.model.User
import kotlinx.coroutines.flow.firstOrNull
import java.time.Instant

data class OverviewData(
    val summary: OverviewSummary,
    val recentCrashes: List<CrashReport>,
    val recentLogins: List<LoginAuditEvent>,
)

data class PagedResult<T>(
    val items: List<T>,
    val page: Int,
    val totalPages: Int,
    val total: Int,
    val fromCache: Boolean = false,
)

class BarberGoRepository(
    private val apiProvider: () -> BarberGoApiService,
    private val sessionStore: SecureSessionStore,
    private val database: BarberGoDatabase,
) {
    private val dao = database.dao()

    fun hasValidSession(): Boolean = sessionStore.getValidToken() != null

    fun getActiveProjectId(): String? = sessionStore.getActiveProjectId()

    fun setActiveProjectId(projectId: String?) {
        sessionStore.saveActiveProjectId(projectId)
    }

    fun getApiBaseUrl(defaultUrl: String): String =
        sessionStore.getApiBaseUrl() ?: defaultUrl

    fun saveApiBaseUrl(url: String) {
        sessionStore.saveApiBaseUrl(url.trim())
    }

    suspend fun login(email: String, password: String): User {
        val response = apiProvider().login(LoginRequest(email.trim(), password))
        val token = response.sessionToken
            ?: error("Server did not return a mobile session token")
        val expiresMs = parseIsoEpochMs(response.expiresAt)
        sessionStore.saveSession(
            AuthSession(
                token = token,
                expiresAtEpochMs = expiresMs,
                userEmail = response.user.email,
            ),
        )
        return response.user.toDomain()
    }

    suspend fun register(
        name: String,
        email: String,
        password: String,
        accountName: String?,
    ): User {
        val response = apiProvider().register(
            RegisterRequest(
                email = email.trim(),
                password = password,
                name = name.trim(),
                accountName = accountName?.trim()?.takeIf { it.isNotEmpty() },
            ),
        )
        val token = response.sessionToken
            ?: error("Server did not return a mobile session token")
        val expiresMs = parseIsoEpochMs(response.expiresAt)
        sessionStore.saveSession(
            AuthSession(
                token = token,
                expiresAtEpochMs = expiresMs,
                userEmail = response.user.email,
            ),
        )
        return response.user.toDomain()
    }

    suspend fun getCurrentUser(): User = apiProvider().me().user.toDomain()

    suspend fun logout() {
        runCatching { apiProvider().logout() }
        sessionStore.clearSession()
        database.clearAll()
    }

    suspend fun loadProjects(isOnline: Boolean): Pair<List<Project>, Boolean> {
        if (isOnline) {
            val remote = apiProvider().getProjects().items
            dao.clearProjects()
            dao.upsertProjects(remote.map { it.toEntity() })
            return remote.map { it.toDomain() } to false
        }
        val cached = dao.observeProjects().firstOrNull().orEmpty()
        return cached.map { it.toDomain() } to true
    }

    suspend fun loadOverview(projectId: String): OverviewData {
        val res = apiProvider().getOverview(projectId)
        return OverviewData(
            summary = OverviewSummary(
                openCrashes = res.summary.openCrashes,
                fatalCrashes = res.summary.fatalCrashes,
                totalLogs24h = res.summary.totalLogs24h,
                errorLogs24h = res.summary.errorLogs24h,
                loginSuccess24h = res.summary.loginSuccess24h,
                loginFailure24h = res.summary.loginFailure24h,
            ),
            recentCrashes = res.recentCrashes.map { it.toDomain() },
            recentLogins = res.recentLogins.map { it.toDomain() },
        )
    }

    suspend fun loadCrashes(
        projectId: String,
        page: Int = 1,
        severity: String? = null,
        status: String? = null,
        search: String? = null,
        isOnline: Boolean = true,
    ): PagedResult<CrashReport> {
        if (isOnline) {
            val res = apiProvider().getCrashes(
                projectId = projectId,
                page = page,
                severity = severity,
                status = status,
                search = search?.takeIf { it.isNotBlank() },
            )
            if (page == 1 && severity == null && status == null && search.isNullOrBlank()) {
                dao.clearCrashesForProject(projectId)
                dao.upsertCrashes(res.items.map { it.toEntity() })
            }
            return PagedResult(
                items = res.items.map { it.toDomain() },
                page = res.pagination.page,
                totalPages = res.pagination.totalPages,
                total = res.pagination.total,
                fromCache = false,
            )
        }

        val cached = dao.observeCrashes(projectId).firstOrNull().orEmpty()
            .filter { c ->
                (severity == null || c.severity == severity) &&
                    (status == null || c.status == status) &&
                    (search.isNullOrBlank() ||
                        c.errorType.contains(search, ignoreCase = true) ||
                        c.message.contains(search, ignoreCase = true))
            }
        return PagedResult(
            items = cached.map { it.toDomain() },
            page = 1,
            totalPages = 1,
            total = cached.size,
            fromCache = true,
        )
    }

    suspend fun updateCrashStatus(
        projectId: String,
        crashId: String,
        status: String,
    ): CrashReport {
        val updated = apiProvider().updateCrashStatus(
            projectId = projectId,
            crashId = crashId,
            body = UpdateCrashStatusRequest(status),
        ).crash
        dao.upsertCrashes(listOf(updated.toEntity()))
        return updated.toDomain()
    }

    suspend fun loadLogs(
        projectId: String,
        page: Int = 1,
        level: String? = null,
        service: String? = null,
        search: String? = null,
        isOnline: Boolean = true,
    ): PagedResult<ApplicationLog> {
        if (isOnline) {
            val res = apiProvider().getLogs(
                projectId = projectId,
                page = page,
                level = level,
                service = service?.takeIf { it.isNotBlank() },
                search = search?.takeIf { it.isNotBlank() },
            )
            if (page == 1 && level == null && service.isNullOrBlank() && search.isNullOrBlank()) {
                dao.clearLogsForProject(projectId)
                dao.upsertLogs(res.items.map { it.toEntity() })
            }
            return PagedResult(
                items = res.items.map { it.toDomain() },
                page = res.pagination.page,
                totalPages = res.pagination.totalPages,
                total = res.pagination.total,
                fromCache = false,
            )
        }

        val cached = dao.observeLogs(projectId).firstOrNull().orEmpty()
            .filter { l ->
                (level == null || l.level == level) &&
                    (service.isNullOrBlank() || l.service?.contains(service, ignoreCase = true) == true) &&
                    (search.isNullOrBlank() ||
                        l.message.contains(search, ignoreCase = true) ||
                        l.traceId?.contains(search, ignoreCase = true) == true)
            }
        return PagedResult(
            items = cached.map { it.toDomain() },
            page = 1,
            totalPages = 1,
            total = cached.size,
            fromCache = true,
        )
    }

    suspend fun loadLoginEvents(
        projectId: String,
        page: Int = 1,
        outcome: String? = null,
        search: String? = null,
        isOnline: Boolean = true,
    ): PagedResult<LoginAuditEvent> {
        if (isOnline) {
            val res = apiProvider().getLoginEvents(
                projectId = projectId,
                page = page,
                outcome = outcome,
                search = search?.takeIf { it.isNotBlank() },
            )
            if (page == 1 && outcome == null && search.isNullOrBlank()) {
                dao.clearLoginEventsForProject(projectId)
                dao.upsertLoginEvents(res.items.map { it.toEntity() })
            }
            return PagedResult(
                items = res.items.map { it.toDomain() },
                page = res.pagination.page,
                totalPages = res.pagination.totalPages,
                total = res.pagination.total,
                fromCache = false,
            )
        }

        val cached = dao.observeLoginEvents(projectId).firstOrNull().orEmpty()
            .filter { e ->
                (outcome == null || e.outcome == outcome) &&
                    (search.isNullOrBlank() ||
                        e.actorIdentifier.contains(search, ignoreCase = true) ||
                        e.ipAddress?.contains(search, ignoreCase = true) == true ||
                        e.failureReason?.contains(search, ignoreCase = true) == true)
            }
        return PagedResult(
            items = cached.map { it.toDomain() },
            page = 1,
            totalPages = 1,
            total = cached.size,
            fromCache = true,
        )
    }

    private fun parseIsoEpochMs(iso: String?): Long {
        if (iso.isNullOrBlank()) return System.currentTimeMillis() + 24 * 3600 * 1000L
        return runCatching { Instant.parse(iso).toEpochMilli() }
            .getOrElse { System.currentTimeMillis() + 24 * 3600 * 1000L }
    }

    suspend fun createProject(name: String, environment: String, retentionDays: Int): Project {
        val created = apiProvider().createProject(
            CreateProjectRequest(name = name.trim(), environment = environment.trim(), retentionDays = retentionDays),
        ).project
        dao.upsertProjects(listOf(created.toEntity()))
        return created.toDomain()
    }

    suspend fun updateProjectSettings(
        projectId: String,
        name: String,
        environment: String,
        retentionDays: Int,
    ): Project {
        val updated = apiProvider().updateProject(
            projectId,
            UpdateProjectRequest(name = name.trim(), environment = environment.trim(), retentionDays = retentionDays),
        ).project
        dao.upsertProjects(listOf(updated.toEntity()))
        return updated.toDomain()
    }

    suspend fun purgeProjectData(projectId: String): PurgeResponse =
        apiProvider().purgeProject(projectId)

    suspend fun updateProfile(name: String): User =
        apiProvider().updateProfile(UpdateProfileRequest(name.trim())).user.toDomain()

    suspend fun loadApiKeys(projectId: String): List<ApiKeyInfo> =
        apiProvider().getApiKeys(projectId).items.map { it.toDomain() }

    suspend fun createApiKey(projectId: String, name: String): Pair<ApiKeyInfo, String> {
        val res = apiProvider().createApiKey(projectId, CreateApiKeyRequest(name.trim()))
        return res.apiKey.toDomain() to res.rawKey
    }

    suspend fun rotateApiKey(projectId: String, keyId: String): Pair<ApiKeyInfo, String> {
        val res = apiProvider().rotateApiKey(projectId, keyId)
        return res.apiKey.toDomain() to res.rawKey
    }

    suspend fun revokeApiKey(projectId: String, keyId: String) {
        apiProvider().revokeApiKey(projectId, keyId)
    }

    suspend fun loadMembers(projectId: String): List<ProjectMember> =
        apiProvider().getMembers(projectId).items.map { it.toDomain() }

    suspend fun addMember(projectId: String, email: String, role: String) {
        apiProvider().addMember(projectId, AddMemberRequest(email.trim(), role))
    }

    suspend fun removeMember(projectId: String, userId: String) {
        apiProvider().removeMember(projectId, userId)
    }

    suspend fun loadAlerts(projectId: String): List<AlertRule> =
        apiProvider().getAlerts(projectId).items.map { it.toDomain() }

    suspend fun createAlert(
        projectId: String,
        name: String,
        eventType: String,
        thresholdCount: Int,
        windowMinutes: Int,
        channel: String,
        target: String,
    ) {
        apiProvider().createAlert(
            projectId,
            CreateAlertRuleRequest(
                name = name.trim(),
                eventType = eventType,
                thresholdCount = thresholdCount,
                windowMinutes = windowMinutes,
                channel = channel,
                target = target.trim(),
                enabled = true,
            ),
        )
    }

    suspend fun toggleAlert(projectId: String, alertId: String, enabled: Boolean) {
        apiProvider().toggleAlert(projectId, alertId, ToggleAlertRequest(enabled))
    }

    suspend fun deleteAlert(projectId: String, alertId: String) {
        apiProvider().deleteAlert(projectId, alertId)
    }
}

private fun com.barbergo.app.data.remote.UserDto.toDomain() = User(
    id = id,
    email = email,
    name = name,
    accountId = accountId,
    accountName = accountName,
    createdAt = createdAt,
)

private fun ProjectDto.toEntity() = ProjectEntity(
    id = id,
    name = name,
    slug = slug,
    environment = environment,
    retentionDays = retentionDays,
    role = role,
    createdAt = createdAt,
    updatedAt = updatedAt,
)

private fun ProjectDto.toDomain() = Project(
    id = id,
    name = name,
    slug = slug,
    environment = environment,
    retentionDays = retentionDays,
    role = role,
    createdAt = createdAt,
    updatedAt = updatedAt,
)

private fun ProjectEntity.toDomain() = Project(
    id = id,
    name = name,
    slug = slug,
    environment = environment,
    retentionDays = retentionDays,
    role = role,
    createdAt = createdAt,
    updatedAt = updatedAt,
)

private fun CrashReportDto.toEntity() = CrashReportEntity(
    id = id,
    projectId = projectId,
    errorType = errorType,
    message = message,
    stackTrace = stackTrace,
    severity = severity,
    status = status,
    release = release,
    environment = environment,
    occurrenceCount = occurrenceCount,
    contextJson = context.toString(),
    occurredAt = occurredAt,
    lastSeenAt = lastSeenAt,
)

private fun CrashReportDto.toDomain() = CrashReport(
    id = id,
    projectId = projectId,
    errorType = errorType,
    message = message,
    stackTrace = stackTrace,
    severity = severity,
    status = status,
    release = release,
    environment = environment,
    occurrenceCount = occurrenceCount,
    contextJson = context.toString(),
    occurredAt = occurredAt,
    lastSeenAt = lastSeenAt,
)

private fun CrashReportEntity.toDomain() = CrashReport(
    id = id,
    projectId = projectId,
    errorType = errorType,
    message = message,
    stackTrace = stackTrace,
    severity = severity,
    status = status,
    release = release,
    environment = environment,
    occurrenceCount = occurrenceCount,
    contextJson = contextJson,
    occurredAt = occurredAt,
    lastSeenAt = lastSeenAt,
)

private fun ApplicationLogDto.toEntity() = ApplicationLogEntity(
    id = id,
    projectId = projectId,
    level = level,
    message = message,
    service = service,
    environment = environment,
    traceId = traceId,
    requestId = requestId,
    contextJson = context.toString(),
    timestamp = timestamp,
)

private fun ApplicationLogDto.toDomain() = ApplicationLog(
    id = id,
    projectId = projectId,
    level = level,
    message = message,
    service = service,
    environment = environment,
    traceId = traceId,
    requestId = requestId,
    contextJson = context.toString(),
    timestamp = timestamp,
)

private fun ApplicationLogEntity.toDomain() = ApplicationLog(
    id = id,
    projectId = projectId,
    level = level,
    message = message,
    service = service,
    environment = environment,
    traceId = traceId,
    requestId = requestId,
    contextJson = contextJson,
    timestamp = timestamp,
)

private fun LoginAuditEventDto.toEntity() = LoginEventEntity(
    id = id,
    projectId = projectId,
    outcome = outcome,
    actorIdentifier = actorIdentifier,
    authMethod = authMethod,
    ipAddress = ipAddress,
    failureReason = failureReason,
    environment = environment,
    occurredAt = occurredAt,
)

private fun LoginAuditEventDto.toDomain() = LoginAuditEvent(
    id = id,
    projectId = projectId,
    outcome = outcome,
    actorIdentifier = actorIdentifier,
    authMethod = authMethod,
    ipAddress = ipAddress,
    failureReason = failureReason,
    environment = environment,
    occurredAt = occurredAt,
)

private fun LoginEventEntity.toDomain() = LoginAuditEvent(
    id = id,
    projectId = projectId,
    outcome = outcome,
    actorIdentifier = actorIdentifier,
    authMethod = authMethod,
    ipAddress = ipAddress,
    failureReason = failureReason,
    environment = environment,
    occurredAt = occurredAt,
)

private fun ApiKeyDto.toDomain() = ApiKeyInfo(
    id = id,
    name = name,
    keyPrefix = keyPrefix,
    lastUsedAt = lastUsedAt,
    expiresAt = expiresAt,
    revokedAt = revokedAt,
    createdAt = createdAt,
)

private fun ProjectMemberDto.toDomain() = ProjectMember(
    id = id,
    userId = userId,
    email = email,
    name = name,
    role = role,
    createdAt = createdAt,
)

private fun AlertRuleDto.toDomain() = AlertRule(
    id = id,
    projectId = projectId,
    name = name,
    eventType = eventType,
    thresholdCount = thresholdCount,
    windowMinutes = windowMinutes,
    channel = channel,
    target = target,
    enabled = enabled,
    lastTriggeredAt = lastTriggeredAt,
)
