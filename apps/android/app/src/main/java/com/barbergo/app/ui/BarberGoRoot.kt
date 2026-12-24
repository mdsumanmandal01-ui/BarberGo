package com.barbergo.app.ui

import androidx.compose.animation.Crossfade
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ReceiptLong
import androidx.compose.material.icons.outlined.BugReport
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.Menu
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.barbergo.app.ui.components.OfflineBanner
import com.barbergo.app.ui.components.ProjectSwitcherSheet
import com.barbergo.app.ui.screens.AlertsScreen
import com.barbergo.app.ui.screens.AuthScreen
import com.barbergo.app.ui.screens.CrashesScreen
import com.barbergo.app.ui.screens.LoginActivityScreen
import com.barbergo.app.ui.screens.LogsScreen
import com.barbergo.app.ui.screens.MoreScreen
import com.barbergo.app.ui.screens.OverviewScreen
import com.barbergo.app.ui.screens.ProjectsKeysScreen
import com.barbergo.app.ui.screens.SettingsScreen
import com.barbergo.app.ui.screens.UsersScreen
import com.barbergo.app.ui.state.MainTab
import com.barbergo.app.ui.state.MainViewModel
import com.barbergo.app.ui.state.MoreSection
import com.barbergo.app.ui.theme.BgObsidian
import com.barbergo.app.ui.theme.BorderSubtle
import com.barbergo.app.ui.theme.PrimaryBlue
import com.barbergo.app.ui.theme.SurfaceDark
import com.barbergo.app.ui.theme.SurfaceElevated
import com.barbergo.app.ui.theme.TextMuted
import com.barbergo.app.ui.theme.TextPrimary

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BarberGoRoot(viewModel: MainViewModel) {
    val state by viewModel.uiState.collectAsState()
    val isOnline by viewModel.isOnline.collectAsState()
    var showProjectSheet by remember { mutableStateOf(false) }

    when {
        state.authChecking -> {
            Box(
                modifier = Modifier.fillMaxSize(),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator(color = PrimaryBlue)
            }
        }

        state.user == null -> {
            AuthScreen(
                initialServerUrl = state.serverUrl,
                isSubmitting = state.authSubmitting,
                errorMessage = state.authError,
                onLogin = viewModel::login,
                onRegister = viewModel::register,
                onClearError = viewModel::clearAuthError,
            )
        }

        else -> {
            Scaffold(
                containerColor = BgObsidian,
                topBar = {
                    TopAppBar(
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = SurfaceDark,
                            titleContentColor = TextPrimary,
                        ),
                        title = {
                            Surface(
                                modifier = Modifier.clickable { showProjectSheet = true },
                                shape = RoundedCornerShape(10.dp),
                                color = SurfaceElevated,
                                border = BorderStroke(1.dp, BorderSubtle),
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    Text(
                                        text = state.activeProject?.name ?: "Select Project",
                                        style = MaterialTheme.typography.titleMedium,
                                        color = TextPrimary,
                                    )
                                    Icon(
                                        imageVector = Icons.Outlined.ExpandMore,
                                        contentDescription = "Switch project",
                                        modifier = Modifier.size(18.dp),
                                        tint = TextMuted,
                                    )
                                }
                            }
                        },
                        actions = {
                            IconButton(onClick = { viewModel.refreshActiveTab() }) {
                                Icon(
                                    imageVector = Icons.Outlined.Refresh,
                                    contentDescription = "Refresh",
                                    tint = TextPrimary,
                                )
                            }
                        },
                    )
                },
                bottomBar = {
                    NavigationBar(containerColor = SurfaceDark) {
                        MainTab.entries.forEach { tab ->
                            val icon = when (tab) {
                                MainTab.OVERVIEW -> Icons.Outlined.Dashboard
                                MainTab.CRASHES -> Icons.Outlined.BugReport
                                MainTab.LOGS -> Icons.AutoMirrored.Outlined.ReceiptLong
                                MainTab.ACTIVITY -> Icons.Outlined.VerifiedUser
                                MainTab.MORE -> Icons.Outlined.Menu
                            }
                            NavigationBarItem(
                                selected = state.currentTab == tab,
                                onClick = { viewModel.selectTab(tab) },
                                icon = { Icon(icon, contentDescription = tab.label) },
                                label = { Text(tab.label) },
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = PrimaryBlue,
                                    selectedTextColor = PrimaryBlue,
                                    indicatorColor = PrimaryBlue.copy(alpha = 0.16f),
                                    unselectedIconColor = TextMuted,
                                    unselectedTextColor = TextMuted,
                                ),
                            )
                        }
                    }
                },
            ) { innerPadding ->
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(innerPadding),
                ) {
                    OfflineBanner(visible = !isOnline)
                    Crossfade(targetState = state.currentTab, label = "tab") { tab ->
                        when (tab) {
                            MainTab.OVERVIEW -> OverviewScreen(
                                activeProject = state.activeProject,
                                overviewState = state.overviewState,
                                onRetry = { viewModel.refreshOverview() },
                                onOpenCrashes = { viewModel.selectTab(MainTab.CRASHES) },
                                onOpenActivity = { viewModel.selectTab(MainTab.ACTIVITY) },
                            )

                            MainTab.CRASHES -> CrashesScreen(
                                state = state.crashesState,
                                selectedSeverity = state.crashSeverityFilter,
                                selectedStatus = state.crashStatusFilter,
                                searchQuery = state.crashSearchQuery,
                                isOnline = isOnline,
                                onFilterChange = { sev, st, q -> viewModel.updateCrashFilters(sev, st, q) },
                                onPageChange = { viewModel.refreshCrashes(it) },
                                onUpdateStatus = { id, st, cb -> viewModel.updateCrashStatus(id, st, cb) },
                                onRetry = { viewModel.refreshCrashes() },
                            )

                            MainTab.LOGS -> LogsScreen(
                                state = state.logsState,
                                selectedLevel = state.logLevelFilter,
                                serviceQuery = state.logServiceFilter,
                                searchQuery = state.logSearchQuery,
                                onFilterChange = { lvl, svc, q -> viewModel.updateLogFilters(lvl, svc, q) },
                                onPageChange = { viewModel.refreshLogs(it) },
                                onRetry = { viewModel.refreshLogs() },
                            )

                            MainTab.ACTIVITY -> LoginActivityScreen(
                                state = state.loginEventsState,
                                selectedOutcome = state.loginOutcomeFilter,
                                searchQuery = state.loginSearchQuery,
                                onFilterChange = { out, q -> viewModel.updateLoginFilters(out, q) },
                                onPageChange = { viewModel.refreshLoginEvents(it) },
                                onRetry = { viewModel.refreshLoginEvents() },
                            )

                            MainTab.MORE -> when (state.moreSection) {
                                MoreSection.HUB -> MoreScreen(
                                    user = state.user,
                                    activeProject = state.activeProject,
                                    onOpenProjectsKeys = { viewModel.openMoreSection(MoreSection.PROJECTS_KEYS) },
                                    onOpenUsers = { viewModel.openMoreSection(MoreSection.USERS) },
                                    onOpenAlerts = { viewModel.openMoreSection(MoreSection.ALERTS) },
                                    onOpenSettings = { viewModel.openMoreSection(MoreSection.SETTINGS) },
                                    onLogout = { viewModel.logout() },
                                )

                                MoreSection.PROJECTS_KEYS -> ProjectsKeysScreen(
                                    projects = state.projects,
                                    activeProject = state.activeProject,
                                    apiKeysState = state.apiKeysState,
                                    revealedRawKey = state.revealedRawKey,
                                    feedbackMessage = state.managementMessage,
                                    errorMessage = state.managementError,
                                    onBack = { viewModel.openMoreSection(MoreSection.HUB) },
                                    onSelectProject = {
                                        viewModel.selectProject(it)
                                        viewModel.refreshApiKeys()
                                    },
                                    onCreateProject = viewModel::createProject,
                                    onCreateApiKey = viewModel::createApiKey,
                                    onRotateApiKey = viewModel::rotateApiKey,
                                    onRevokeApiKey = viewModel::revokeApiKey,
                                    onDismissRevealedKey = viewModel::dismissRevealedKey,
                                    onRetryKeys = viewModel::refreshApiKeys,
                                )

                                MoreSection.USERS -> UsersScreen(
                                    activeProject = state.activeProject,
                                    membersState = state.membersState,
                                    feedbackMessage = state.managementMessage,
                                    errorMessage = state.managementError,
                                    onBack = { viewModel.openMoreSection(MoreSection.HUB) },
                                    onAddMember = viewModel::addMember,
                                    onRemoveMember = viewModel::removeMember,
                                    onRetry = viewModel::refreshMembers,
                                )

                                MoreSection.ALERTS -> AlertsScreen(
                                    activeProject = state.activeProject,
                                    alertsState = state.alertsState,
                                    feedbackMessage = state.managementMessage,
                                    errorMessage = state.managementError,
                                    onBack = { viewModel.openMoreSection(MoreSection.HUB) },
                                    onCreateAlert = viewModel::createAlert,
                                    onToggleAlert = viewModel::toggleAlert,
                                    onDeleteAlert = viewModel::deleteAlert,
                                    onRetry = viewModel::refreshAlerts,
                                )

                                MoreSection.SETTINGS -> SettingsScreen(
                                    user = state.user,
                                    activeProject = state.activeProject,
                                    feedbackMessage = state.managementMessage,
                                    errorMessage = state.managementError,
                                    onBack = { viewModel.openMoreSection(MoreSection.HUB) },
                                    onSaveProfile = viewModel::updateProfile,
                                    onSaveProjectSettings = viewModel::updateProjectSettings,
                                    onPurgeData = viewModel::purgeProjectData,
                                    onLogout = viewModel::logout,
                                )
                            }
                        }
                    }
                }
            }

            if (showProjectSheet) {
                ProjectSwitcherSheet(
                    projects = state.projects,
                    activeProjectId = state.activeProject?.id,
                    onSelect = { viewModel.selectProject(it) },
                    onDismiss = { showProjectSheet = false },
                )
            }
        }
    }
}
