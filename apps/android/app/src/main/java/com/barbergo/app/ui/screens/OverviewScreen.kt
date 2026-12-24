package com.barbergo.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.barbergo.app.data.repository.OverviewData
import com.barbergo.app.domain.model.Project
import com.barbergo.app.ui.components.BarberGoCard
import com.barbergo.app.ui.components.EmptyStateCard
import com.barbergo.app.ui.components.ErrorStateCard
import com.barbergo.app.ui.components.HealthDistributionBar
import com.barbergo.app.ui.components.LoadingStateCard
import com.barbergo.app.ui.components.StatusPill
import com.barbergo.app.ui.state.UiState
import com.barbergo.app.ui.theme.MonoTextStyle
import com.barbergo.app.ui.theme.StatusDanger
import com.barbergo.app.ui.theme.StatusSuccess
import com.barbergo.app.ui.theme.StatusWarning
import com.barbergo.app.ui.theme.TextMuted
import com.barbergo.app.ui.theme.TextPrimary
import com.barbergo.app.ui.theme.TextSecondary

@Composable
fun OverviewScreen(
    activeProject: Project?,
    overviewState: UiState<OverviewData>,
    onRetry: () -> Unit,
    onOpenCrashes: () -> Unit,
    onOpenActivity: () -> Unit,
) {
    if (activeProject == null) {
        Column(modifier = Modifier.padding(16.dp)) {
            EmptyStateCard(
                title = "No project selected",
                description = "Create a project on the dashboard or in Projects to view diagnostics.",
            )
        }
        return
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Column {
                Text(
                    text = activeProject.name,
                    style = MaterialTheme.typography.headlineSmall,
                    color = TextPrimary,
                )
                Text(
                    text = "24-hour diagnostic activity • ${activeProject.environment}",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary,
                )
            }
        }

        when (overviewState) {
            UiState.Idle, UiState.Loading -> {
                item { LoadingStateCard("Loading 24h overview...") }
            }
            is UiState.Error -> {
                item { ErrorStateCard(overviewState.message, onRetry = onRetry) }
            }
            is UiState.Success -> {
                val data = overviewState.data
                val summary = data.summary

                item {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            MetricTile(
                                label = "OPEN CRASHES",
                                value = summary.openCrashes.toString(),
                                modifier = Modifier.weight(1f),
                            )
                            MetricTile(
                                label = "FATAL CRASHES",
                                value = summary.fatalCrashes.toString(),
                                highlightColor = if (summary.fatalCrashes > 0) StatusDanger else TextPrimary,
                                modifier = Modifier.weight(1f),
                            )
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            MetricTile(
                                label = "LOGS (24H)",
                                value = summary.totalLogs24h.toString(),
                                modifier = Modifier.weight(1f),
                            )
                            MetricTile(
                                label = "LOGIN FAILURES",
                                value = summary.loginFailure24h.toString(),
                                highlightColor = if (summary.loginFailure24h > 0) StatusWarning else TextPrimary,
                                modifier = Modifier.weight(1f),
                            )
                        }
                    }
                }

                item {
                    BarberGoCard {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text(
                                text = "24h Auth & Log Health",
                                style = MaterialTheme.typography.titleMedium,
                            )
                            HealthDistributionBar(
                                segments = listOf(
                                    Triple("Success Logins", summary.loginSuccess24h, StatusSuccess),
                                    Triple("Failed Logins", summary.loginFailure24h, StatusDanger),
                                    Triple("Error Logs", summary.errorLogs24h, StatusWarning),
                                ),
                            )
                        }
                    }
                }

                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Recent Crash Reports", style = MaterialTheme.typography.titleMedium)
                        TextButton(onClick = onOpenCrashes) { Text("View all") }
                    }
                }

                if (data.recentCrashes.isEmpty()) {
                    item {
                        EmptyStateCard(
                            title = "No recent crashes",
                            description = "No crash reports recorded in this project.",
                        )
                    }
                } else {
                    items(data.recentCrashes, key = { it.id }) { crash ->
                        BarberGoCard(onClick = onOpenCrashes) {
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = crash.errorType,
                                        style = MonoTextStyle,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimary,
                                    )
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        StatusPill(crash.severity)
                                        StatusPill(crash.status)
                                    }
                                }
                                Text(
                                    text = crash.message,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextSecondary,
                                )
                            }
                        }
                    }
                }

                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Recent Login Activity", style = MaterialTheme.typography.titleMedium)
                        TextButton(onClick = onOpenActivity) { Text("View all") }
                    }
                }

                if (data.recentLogins.isEmpty()) {
                    item {
                        EmptyStateCard(
                            title = "No recent login events",
                            description = "Authentication audit events will appear here.",
                        )
                    }
                } else {
                    items(data.recentLogins, key = { it.id }) { ev ->
                        BarberGoCard(onClick = onOpenActivity) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(ev.actorIdentifier, style = MonoTextStyle, color = TextPrimary)
                                    Text(
                                        text = "${ev.authMethod} ${ev.ipAddress?.let { "• $it" } ?: ""}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextMuted,
                                    )
                                }
                                StatusPill(ev.outcome)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MetricTile(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    highlightColor: androidx.compose.ui.graphics.Color = TextPrimary,
) {
    BarberGoCard(modifier = modifier) {
        Column {
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = TextMuted,
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = value,
                fontSize = 26.sp,
                fontWeight = FontWeight.Bold,
                color = highlightColor,
            )
        }
    }
}
