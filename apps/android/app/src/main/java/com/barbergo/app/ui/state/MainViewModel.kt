package com.barbergo.app.ui.state

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.barbergo.app.data.network.NetworkMonitor
import com.barbergo.app.data.repository.BarberGoRepository
import com.barbergo.app.data.repository.OverviewData
import com.barbergo.app.data.repository.PagedResult
import com.barbergo.app.domain.model.AlertRule
import com.barbergo.app.domain.model.ApiKeyInfo
import com.barbergo.app.domain.model.ApplicationLog
import com.barbergo.app.domain.model.CrashReport
import com.barbergo.app.domain.model.LoginAuditEvent
import com.barbergo.app.domain.model.Project
import com.barbergo.app.domain.model.ProjectMember
import com.barbergo.app.domain.model.User
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class MainTab(val label: String) {
    OVERVIEW("Overview"),
    CRASHES("Crashes"),
    LOGS("Logs"),
    ACTIVITY("Activity"),
    MORE("More"),
}

enum class MoreSection {
    HUB,
    PROJECTS_KEYS,
    USERS,
    ALERTS,
    SETTINGS,
}

sealed interface UiState<out T> {
    data object Idle : UiState<Nothing>
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}

data class AppUiState(
    val authChecking: Boolean = true,
    val user: User? = null,
    val authSubmitting: Boolean = false,
    val authError: String? = null,
    val serverUrl: String = "",
    val projects: List<Project> = emptyList(),
    val activeProject: Project? = null,
    val currentTab: MainTab = MainTab.OVERVIEW,
    val overviewState: UiState<OverviewData> = UiState.Idle,
    val crashesState: UiState<PagedResult<CrashReport>> = UiState.Idle,
    val crashSeverityFilter: String? = null,
    val crashStatusFilter: String? = null,
    val crashSearchQuery: String = "",
    val logsState: UiState<PagedResult<ApplicationLog>> = UiState.Idle,
    val logLevelFilter: String? = null,
    val logServiceFilter: String = "",
    val logSearchQuery: String = "",
    val loginEventsState: UiState<PagedResult<LoginAuditEvent>> = UiState.Idle,
    val loginOutcomeFilter: String? = null,
    val loginSearchQuery: String = "",
    val moreSection: MoreSection = MoreSection.HUB,
    val apiKeysState: UiState<List<ApiKeyInfo>> = UiState.Idle,
    val revealedRawKey: String? = null,
    val membersState: UiState<List<ProjectMember>> = UiState.Idle,
    val alertsState: UiState<List<AlertRule>> = UiState.Idle,
    val managementMessage: String? = null,
    val managementError: String? = null,
)

class MainViewModel(
    private val repository: BarberGoRepository,
    networkMonitor: NetworkMonitor,
    defaultApiUrl: String,
    private val onServerUrlUpdated: () -> Unit = {},
) : ViewModel() {

    val isOnline: StateFlow<Boolean> = networkMonitor.isOnline

    private val _uiState = MutableStateFlow(
        AppUiState(serverUrl = repository.getApiBaseUrl(defaultApiUrl)),
    )
    val uiState: StateFlow<AppUiState> = _uiState.asStateFlow()

    init {
        restoreSession()
    }

    fun restoreSession() {
        viewModelScope.launch {
            if (!repository.hasValidSession()) {
                _uiState.update { it.copy(authChecking = false, user = null) }
                return@launch
            }
            runCatching {
                val user = repository.getCurrentUser()
                _uiState.update { it.copy(authChecking = false, user = user) }
                loadProjectsAndActiveData()
            }.onFailure {
                _uiState.update { it.copy(authChecking = false, user = null) }
            }
        }
    }

    fun handleUnauthorized() {
        _uiState.update {
            it.copy(
                authChecking = false,
                user = null,
                projects = emptyList(),
                activeProject = null,
                overviewState = UiState.Idle,
                crashesState = UiState.Idle,
                logsState = UiState.Idle,
                loginEventsState = UiState.Idle,
            )
        }
    }

    fun login(email: String, password: String, serverUrl: String) {
        viewModelScope.launch {
            applyServerUrlIfChanged(serverUrl)
            _uiState.update { it.copy(authSubmitting = true, authError = null) }
            runCatching {
                val user = repository.login(email, password)
                _uiState.update { it.copy(authSubmitting = false, user = user) }
                loadProjectsAndActiveData()
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        authSubmitting = false,
                        authError = err.message ?: "Sign in failed",
                    )
                }
            }
        }
    }

    fun register(
        name: String,
        email: String,
        password: String,
        accountName: String?,
        serverUrl: String,
    ) {
        viewModelScope.launch {
            applyServerUrlIfChanged(serverUrl)
            _uiState.update { it.copy(authSubmitting = true, authError = null) }
            runCatching {
                val user = repository.register(name, email, password, accountName)
                _uiState.update { it.copy(authSubmitting = false, user = user) }
                loadProjectsAndActiveData()
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        authSubmitting = false,
                        authError = err.message ?: "Registration failed",
                    )
                }
            }
        }
    }

    fun clearAuthError() {
        _uiState.update { it.copy(authError = null) }
    }

    fun logout() {
        viewModelScope.launch {
            repository.logout()
            handleUnauthorized()
        }
    }

    fun selectTab(tab: MainTab) {
        _uiState.update { it.copy(currentTab = tab) }
        when (tab) {
            MainTab.OVERVIEW -> if (_uiState.value.overviewState is UiState.Idle) refreshOverview()
            MainTab.CRASHES -> if (_uiState.value.crashesState is UiState.Idle) refreshCrashes()
            MainTab.LOGS -> if (_uiState.value.logsState is UiState.Idle) refreshLogs()
            MainTab.ACTIVITY -> if (_uiState.value.loginEventsState is UiState.Idle) refreshLoginEvents()
            MainTab.MORE -> Unit
        }
    }

    fun selectProject(project: Project) {
        repository.setActiveProjectId(project.id)
        _uiState.update {
            it.copy(
                activeProject = project,
                overviewState = UiState.Idle,
                crashesState = UiState.Idle,
                logsState = UiState.Idle,
                loginEventsState = UiState.Idle,
                apiKeysState = UiState.Idle,
                membersState = UiState.Idle,
                alertsState = UiState.Idle,
                revealedRawKey = null,
            )
        }
        refreshActiveTab()
    }

    fun refreshActiveTab() {
        when (_uiState.value.currentTab) {
            MainTab.OVERVIEW -> refreshOverview()
            MainTab.CRASHES -> refreshCrashes()
            MainTab.LOGS -> refreshLogs()
            MainTab.ACTIVITY -> refreshLoginEvents()
            MainTab.MORE -> refreshProjectsOnly()
        }
    }

    private fun loadProjectsAndActiveData() {
        viewModelScope.launch {
            runCatching {
                val (projects, _) = repository.loadProjects(isOnline.value)
                val storedId = repository.getActiveProjectId()
                val active = projects.firstOrNull { it.id == storedId } ?: projects.firstOrNull()
                if (active != null) repository.setActiveProjectId(active.id)
                _uiState.update { it.copy(projects = projects, activeProject = active) }
                refreshActiveTab()
            }.onFailure { err ->
                _uiState.update {
                    it.copy(overviewState = UiState.Error(err.message ?: "Failed to load projects"))
                }
            }
        }
    }

    private fun refreshProjectsOnly() {
        viewModelScope.launch {
            runCatching {
                val (projects, _) = repository.loadProjects(isOnline.value)
                _uiState.update { state ->
                    val active = projects.firstOrNull { it.id == state.activeProject?.id }
                        ?: projects.firstOrNull()
                    state.copy(projects = projects, activeProject = active)
                }
            }
        }
    }

    fun refreshOverview() {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(overviewState = UiState.Loading) }
            runCatching { repository.loadOverview(projectId) }
                .onSuccess { data -> _uiState.update { it.copy(overviewState = UiState.Success(data)) } }
                .onFailure { err ->
                    _uiState.update {
                        it.copy(overviewState = UiState.Error(err.message ?: "Failed to load overview"))
                    }
                }
        }
    }

    fun updateCrashFilters(severity: String? = _uiState.value.crashSeverityFilter, status: String? = _uiState.value.crashStatusFilter, search: String = _uiState.value.crashSearchQuery) {
        _uiState.update {
            it.copy(crashSeverityFilter = severity, crashStatusFilter = status, crashSearchQuery = search)
        }
        refreshCrashes(page = 1)
    }

    fun refreshCrashes(page: Int = 1) {
        val projectId = _uiState.value.activeProject?.id ?: return
        val s = _uiState.value
        viewModelScope.launch {
            _uiState.update { it.copy(crashesState = UiState.Loading) }
            runCatching {
                repository.loadCrashes(
                    projectId = projectId,
                    page = page,
                    severity = s.crashSeverityFilter,
                    status = s.crashStatusFilter,
                    search = s.crashSearchQuery,
                    isOnline = isOnline.value,
                )
            }.onSuccess { result ->
                _uiState.update { it.copy(crashesState = UiState.Success(result)) }
            }.onFailure { err ->
                _uiState.update {
                    it.copy(crashesState = UiState.Error(err.message ?: "Failed to load crashes"))
                }
            }
        }
    }

    fun updateCrashStatus(crashId: String, nextStatus: String, onDone: (CrashReport) -> Unit = {}) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            runCatching { repository.updateCrashStatus(projectId, crashId, nextStatus) }
                .onSuccess { updated ->
                    onDone(updated)
                    val currentPage = (_uiState.value.crashesState as? UiState.Success)?.data?.page ?: 1
                    refreshCrashes(page = currentPage)
                }
        }
    }

    fun updateLogFilters(level: String? = _uiState.value.logLevelFilter, service: String = _uiState.value.logServiceFilter, search: String = _uiState.value.logSearchQuery) {
        _uiState.update {
            it.copy(logLevelFilter = level, logServiceFilter = service, logSearchQuery = search)
        }
        refreshLogs(page = 1)
    }

    fun refreshLogs(page: Int = 1) {
        val projectId = _uiState.value.activeProject?.id ?: return
        val s = _uiState.value
        viewModelScope.launch {
            _uiState.update { it.copy(logsState = UiState.Loading) }
            runCatching {
                repository.loadLogs(
                    projectId = projectId,
                    page = page,
                    level = s.logLevelFilter,
                    service = s.logServiceFilter,
                    search = s.logSearchQuery,
                    isOnline = isOnline.value,
                )
            }.onSuccess { result ->
                _uiState.update { it.copy(logsState = UiState.Success(result)) }
            }.onFailure { err ->
                _uiState.update {
                    it.copy(logsState = UiState.Error(err.message ?: "Failed to load logs"))
                }
            }
        }
    }

    fun updateLoginFilters(outcome: String? = _uiState.value.loginOutcomeFilter, search: String = _uiState.value.loginSearchQuery) {
        _uiState.update {
            it.copy(loginOutcomeFilter = outcome, loginSearchQuery = search)
        }
        refreshLoginEvents(page = 1)
    }

    fun refreshLoginEvents(page: Int = 1) {
        val projectId = _uiState.value.activeProject?.id ?: return
        val s = _uiState.value
        viewModelScope.launch {
            _uiState.update { it.copy(loginEventsState = UiState.Loading) }
            runCatching {
                repository.loadLoginEvents(
                    projectId = projectId,
                    page = page,
                    outcome = s.loginOutcomeFilter,
                    search = s.loginSearchQuery,
                    isOnline = isOnline.value,
                )
            }.onSuccess { result ->
                _uiState.update { it.copy(loginEventsState = UiState.Success(result)) }
            }.onFailure { err ->
                _uiState.update {
                    it.copy(loginEventsState = UiState.Error(err.message ?: "Failed to load login events"))
                }
            }
        }
    }

    private fun applyServerUrlIfChanged(serverUrl: String) {
        val trimmed = serverUrl.trim()
        if (trimmed.isNotEmpty() && trimmed != _uiState.value.serverUrl) {
            repository.saveApiBaseUrl(trimmed)
            _uiState.update { it.copy(serverUrl = trimmed) }
            onServerUrlUpdated()
        }
    }

    fun openMoreSection(section: MoreSection) {
        _uiState.update { it.copy(moreSection = section, managementMessage = null, managementError = null) }
        when (section) {
            MoreSection.HUB -> Unit
            MoreSection.PROJECTS_KEYS -> refreshApiKeys()
            MoreSection.USERS -> refreshMembers()
            MoreSection.ALERTS -> refreshAlerts()
            MoreSection.SETTINGS -> Unit
        }
    }

    fun clearManagementFeedback() {
        _uiState.update { it.copy(managementMessage = null, managementError = null) }
    }

    fun dismissRevealedKey() {
        _uiState.update { it.copy(revealedRawKey = null) }
    }

    fun createProject(name: String, environment: String, retentionDays: Int) {
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null, managementMessage = null) }
            runCatching { repository.createProject(name, environment, retentionDays) }
                .onSuccess { created ->
                    refreshProjectsOnly()
                    selectProject(created)
                    _uiState.update { it.copy(managementMessage = "Created project ${created.name}") }
                    refreshApiKeys()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to create project") }
                }
        }
    }

    fun refreshApiKeys() {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(apiKeysState = UiState.Loading) }
            runCatching { repository.loadApiKeys(projectId) }
                .onSuccess { items -> _uiState.update { it.copy(apiKeysState = UiState.Success(items)) } }
                .onFailure { err ->
                    _uiState.update { it.copy(apiKeysState = UiState.Error(err.message ?: "Failed to load API keys")) }
                }
        }
    }

    fun createApiKey(name: String) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null) }
            runCatching { repository.createApiKey(projectId, name) }
                .onSuccess { (_, rawKey) ->
                    _uiState.update { it.copy(revealedRawKey = rawKey) }
                    refreshApiKeys()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to create API key") }
                }
        }
    }

    fun rotateApiKey(keyId: String) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null) }
            runCatching { repository.rotateApiKey(projectId, keyId) }
                .onSuccess { (_, rawKey) ->
                    _uiState.update { it.copy(revealedRawKey = rawKey) }
                    refreshApiKeys()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to rotate API key") }
                }
        }
    }

    fun revokeApiKey(keyId: String) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null) }
            runCatching { repository.revokeApiKey(projectId, keyId) }
                .onSuccess { refreshApiKeys() }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to revoke API key") }
                }
        }
    }

    fun refreshMembers() {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(membersState = UiState.Loading) }
            runCatching { repository.loadMembers(projectId) }
                .onSuccess { items -> _uiState.update { it.copy(membersState = UiState.Success(items)) } }
                .onFailure { err ->
                    _uiState.update { it.copy(membersState = UiState.Error(err.message ?: "Failed to load members")) }
                }
        }
    }

    fun addMember(email: String, role: String) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null, managementMessage = null) }
            runCatching { repository.addMember(projectId, email, role) }
                .onSuccess {
                    _uiState.update { it.copy(managementMessage = "Member added") }
                    refreshMembers()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to add member") }
                }
        }
    }

    fun removeMember(userId: String) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null, managementMessage = null) }
            runCatching { repository.removeMember(projectId, userId) }
                .onSuccess {
                    _uiState.update { it.copy(managementMessage = "Member removed") }
                    refreshMembers()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to remove member") }
                }
        }
    }

    fun refreshAlerts() {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(alertsState = UiState.Loading) }
            runCatching { repository.loadAlerts(projectId) }
                .onSuccess { items -> _uiState.update { it.copy(alertsState = UiState.Success(items)) } }
                .onFailure { err ->
                    _uiState.update { it.copy(alertsState = UiState.Error(err.message ?: "Failed to load alerts")) }
                }
        }
    }

    fun createAlert(
        name: String,
        eventType: String,
        thresholdCount: Int,
        windowMinutes: Int,
        channel: String,
        target: String,
    ) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null, managementMessage = null) }
            runCatching {
                repository.createAlert(projectId, name, eventType, thresholdCount, windowMinutes, channel, target)
            }.onSuccess {
                _uiState.update { it.copy(managementMessage = "Alert rule created") }
                refreshAlerts()
            }.onFailure { err ->
                _uiState.update { it.copy(managementError = err.message ?: "Failed to create alert rule") }
            }
        }
    }

    fun toggleAlert(alertId: String, enabled: Boolean) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null) }
            runCatching { repository.toggleAlert(projectId, alertId, enabled) }
                .onSuccess { refreshAlerts() }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to update alert") }
                }
        }
    }

    fun deleteAlert(alertId: String) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null) }
            runCatching { repository.deleteAlert(projectId, alertId) }
                .onSuccess { refreshAlerts() }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to delete alert") }
                }
        }
    }

    fun updateProfile(name: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null, managementMessage = null) }
            runCatching { repository.updateProfile(name) }
                .onSuccess { updated ->
                    _uiState.update { it.copy(user = updated, managementMessage = "Profile updated") }
                }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to update profile") }
                }
        }
    }

    fun updateProjectSettings(name: String, environment: String, retentionDays: Int) {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null, managementMessage = null) }
            runCatching { repository.updateProjectSettings(projectId, name, environment, retentionDays) }
                .onSuccess { updated ->
                    _uiState.update { it.copy(activeProject = updated, managementMessage = "Project settings saved") }
                    refreshProjectsOnly()
                }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to save project settings") }
                }
        }
    }

    fun purgeProjectData() {
        val projectId = _uiState.value.activeProject?.id ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(managementError = null, managementMessage = null) }
            runCatching { repository.purgeProjectData(projectId) }
                .onSuccess { res ->
                    _uiState.update {
                        it.copy(
                            managementMessage = "Purged ${res.purged.crashesDeleted} crashes, ${res.purged.logsDeleted} logs, ${res.purged.loginEventsDeleted} login events",
                        )
                    }
                }
                .onFailure { err ->
                    _uiState.update { it.copy(managementError = err.message ?: "Failed to run retention purge") }
                }
        }
    }

    class Factory(
        private val repository: BarberGoRepository,
        private val networkMonitor: NetworkMonitor,
        private val defaultApiUrl: String,
        private val onServerUrlUpdated: () -> Unit = {},
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return MainViewModel(repository, networkMonitor, defaultApiUrl, onServerUrlUpdated) as T
        }
    }
}
