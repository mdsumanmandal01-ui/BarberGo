package com.barbergo.app.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.barbergo.app.domain.model.AlertRule
import com.barbergo.app.domain.model.Project
import com.barbergo.app.ui.components.BarberGoCard
import com.barbergo.app.ui.components.EmptyStateCard
import com.barbergo.app.ui.components.ErrorStateCard
import com.barbergo.app.ui.components.LoadingStateCard
import com.barbergo.app.ui.components.StatusPill
import com.barbergo.app.ui.state.UiState
import com.barbergo.app.ui.theme.MonoTextStyle
import com.barbergo.app.ui.theme.PrimaryBlue
import com.barbergo.app.ui.theme.StatusDanger
import com.barbergo.app.ui.theme.StatusSuccess
import com.barbergo.app.ui.theme.TextMuted
import com.barbergo.app.ui.theme.TextPrimary
import com.barbergo.app.ui.theme.TextSecondary

private val EVENT_TYPES = listOf("crash_spike", "new_crash", "fatal_log", "login_failure_spike")
private val CHANNELS = listOf("webhook", "slack", "email")

@Composable
fun AlertsScreen(
    activeProject: Project?,
    alertsState: UiState<List<AlertRule>>,
    feedbackMessage: String?,
    errorMessage: String?,
    onBack: () -> Unit,
    onCreateAlert: (name: String, eventType: String, threshold: Int, windowMinutes: Int, channel: String, target: String) -> Unit,
    onToggleAlert: (alertId: String, enabled: Boolean) -> Unit,
    onDeleteAlert: (alertId: String) -> Unit,
    onRetry: () -> Unit,
) {
    var name by remember { mutableStateOf("") }
    var eventType by remember { mutableStateOf(EVENT_TYPES.first()) }
    var thresholdText by remember { mutableStateOf("5") }
    var windowText by remember { mutableStateOf("15") }
    var channel by remember { mutableStateOf(CHANNELS.first()) }
    var target by remember { mutableStateOf("") }
    var pendingDelete by remember { mutableStateOf<AlertRule?>(null) }

    val isAdmin = activeProject?.role in listOf("owner", "admin")

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back")
                }
                Text("Alert Rules", style = MaterialTheme.typography.headlineSmall)
            }
        }

        if (!errorMessage.isNullOrBlank()) {
            item { BarberGoCard { Text(errorMessage, color = StatusDanger, style = MaterialTheme.typography.bodySmall) } }
        }
        if (!feedbackMessage.isNullOrBlank()) {
            item { BarberGoCard { Text(feedbackMessage, color = StatusSuccess, style = MaterialTheme.typography.bodySmall) } }
        }

        if (activeProject == null) {
            item { EmptyStateCard("No project selected", "Select a project to manage alert rules.") }
            return@LazyColumn
        }

        if (isAdmin) {
            item {
                BarberGoCard {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Create Alert Rule", style = MaterialTheme.typography.titleMedium)
                        OutlinedTextField(
                            value = name,
                            onValueChange = { name = it },
                            label = { Text("Rule Name") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            EVENT_TYPES.forEach { t ->
                                FilterChip(
                                    selected = eventType == t,
                                    onClick = { eventType = t },
                                    label = { Text(t) },
                                )
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = thresholdText,
                                onValueChange = { thresholdText = it.filter(Char::isDigit) },
                                label = { Text("Threshold") },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                            OutlinedTextField(
                                value = windowText,
                                onValueChange = { windowText = it.filter(Char::isDigit) },
                                label = { Text("Window (m)") },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            CHANNELS.forEach { ch ->
                                FilterChip(
                                    selected = channel == ch,
                                    onClick = { channel = ch },
                                    label = { Text(ch) },
                                )
                            }
                        }
                        OutlinedTextField(
                            value = target,
                            onValueChange = { target = it },
                            label = { Text("Target (https://... or email)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Button(
                            onClick = {
                                onCreateAlert(
                                    name,
                                    eventType,
                                    thresholdText.toIntOrNull()?.coerceAtLeast(1) ?: 1,
                                    windowText.toIntOrNull()?.coerceAtLeast(1) ?: 15,
                                    channel,
                                    target,
                                )
                                name = ""
                                target = ""
                            },
                            enabled = name.trim().length >= 2 && target.trim().length >= 3,
                            colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                            shape = RoundedCornerShape(10.dp),
                        ) {
                            Text("Create Alert Rule")
                        }
                    }
                }
            }
        }

        when (alertsState) {
            UiState.Idle, UiState.Loading -> item { LoadingStateCard("Loading alert rules...") }
            is UiState.Error -> item { ErrorStateCard(alertsState.message, onRetry = onRetry) }
            is UiState.Success -> {
                val rules = alertsState.data
                if (rules.isEmpty()) {
                    item {
                        EmptyStateCard(
                            title = "No alert rules",
                            description = "Create a rule above to monitor crash or login failure spikes.",
                        )
                    }
                } else {
                    items(rules, key = { it.id }) { rule ->
                        BarberGoCard {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(rule.name, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                    StatusPill(if (rule.enabled) "active" else "disabled")
                                }
                                Text(
                                    text = "${rule.eventType} >= ${rule.thresholdCount} in ${rule.windowMinutes}m",
                                    style = MonoTextStyle,
                                    color = TextSecondary,
                                )
                                Text(
                                    text = "${rule.channel}: ${rule.target}",
                                    style = MonoTextStyle,
                                    color = TextMuted,
                                )
                                if (isAdmin) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Switch(
                                            checked = rule.enabled,
                                            onCheckedChange = { onToggleAlert(rule.id, it) },
                                        )
                                        OutlinedButton(onClick = { pendingDelete = rule }) {
                                            Text("Delete", color = StatusDanger)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    pendingDelete?.let { rule ->
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text("Delete Alert Rule?") },
            text = { Text("Delete \"${rule.name}\"? This cannot be undone.") },
            confirmButton = {
                Button(
                    colors = ButtonDefaults.buttonColors(containerColor = StatusDanger),
                    onClick = {
                        pendingDelete = null
                        onDeleteAlert(rule.id)
                    },
                ) { Text("Delete") }
            },
            dismissButton = {
                TextButton(onClick = { pendingDelete = null }) { Text("Cancel") }
            },
        )
    }
}
