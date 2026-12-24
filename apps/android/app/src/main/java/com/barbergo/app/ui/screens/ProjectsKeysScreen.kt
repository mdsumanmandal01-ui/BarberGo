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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import com.barbergo.app.domain.model.ApiKeyInfo
import com.barbergo.app.domain.model.Project
import com.barbergo.app.ui.components.BarberGoCard
import com.barbergo.app.ui.components.EmptyStateCard
import com.barbergo.app.ui.components.ErrorStateCard
import com.barbergo.app.ui.components.LoadingStateCard
import com.barbergo.app.ui.components.StatusPill
import com.barbergo.app.ui.state.UiState
import com.barbergo.app.ui.theme.BgObsidian
import com.barbergo.app.ui.theme.MonoTextStyle
import com.barbergo.app.ui.theme.PrimaryBlue
import com.barbergo.app.ui.theme.StatusDanger
import com.barbergo.app.ui.theme.StatusSuccess
import com.barbergo.app.ui.theme.TextMuted
import com.barbergo.app.ui.theme.TextPrimary
import com.barbergo.app.ui.theme.TextSecondary

@Composable
fun ProjectsKeysScreen(
    projects: List<Project>,
    activeProject: Project?,
    apiKeysState: UiState<List<ApiKeyInfo>>,
    revealedRawKey: String?,
    feedbackMessage: String?,
    errorMessage: String?,
    onBack: () -> Unit,
    onSelectProject: (Project) -> Unit,
    onCreateProject: (name: String, env: String, retentionDays: Int) -> Unit,
    onCreateApiKey: (name: String) -> Unit,
    onRotateApiKey: (keyId: String) -> Unit,
    onRevokeApiKey: (keyId: String) -> Unit,
    onDismissRevealedKey: () -> Unit,
    onRetryKeys: () -> Unit,
) {
    var projectName by remember { mutableStateOf("") }
    var projectEnv by remember { mutableStateOf("production") }
    var keyName by remember { mutableStateOf("") }
    var pendingRevokeId by remember { mutableStateOf<String?>(null) }
    var pendingRotateId by remember { mutableStateOf<String?>(null) }
    var copiedBanner by remember { mutableStateOf(false) }
    val clipboard = LocalClipboardManager.current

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
                Text("Projects & API Keys", style = MaterialTheme.typography.headlineSmall)
            }
        }

        if (!errorMessage.isNullOrBlank()) {
            item {
                BarberGoCard {
                    Text(errorMessage, color = StatusDanger, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        if (!feedbackMessage.isNullOrBlank()) {
            item {
                BarberGoCard {
                    Text(feedbackMessage, color = StatusSuccess, style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        item {
            BarberGoCard {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Create Project", style = MaterialTheme.typography.titleMedium)
                    OutlinedTextField(
                        value = projectName,
                        onValueChange = { projectName = it },
                        label = { Text("Project Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = projectEnv,
                        onValueChange = { projectEnv = it },
                        label = { Text("Default Environment") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = {
                            onCreateProject(projectName, projectEnv, 90)
                            projectName = ""
                        },
                        enabled = projectName.trim().length >= 2,
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Text("Create Project")
                    }
                }
            }
        }

        item {
            Text("Your Projects (${projects.size})", style = MaterialTheme.typography.titleMedium)
        }

        items(projects, key = { it.id }) { proj ->
            BarberGoCard(onClick = { onSelectProject(proj) }) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(proj.name, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                        Text("${proj.slug} • ${proj.environment}", style = MonoTextStyle, color = TextSecondary)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (proj.id == activeProject?.id) StatusPill("active")
                        StatusPill(proj.role)
                    }
                }
            }
        }

        if (activeProject != null) {
            item {
                Spacer(modifier = Modifier.height(6.dp))
                Text("API Keys — ${activeProject.name}", style = MaterialTheme.typography.titleMedium)
            }

            if (isAdmin) {
                item {
                    BarberGoCard {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedTextField(
                                value = keyName,
                                onValueChange = { keyName = it },
                                label = { Text("New Key Label (e.g. Mobile SDK)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                            )
                            Button(
                                onClick = {
                                    onCreateApiKey(keyName)
                                    keyName = ""
                                },
                                enabled = keyName.trim().length >= 2,
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                                shape = RoundedCornerShape(10.dp),
                            ) {
                                Text("Generate API Key")
                            }
                        }
                    }
                }
            }

            when (apiKeysState) {
                UiState.Idle, UiState.Loading -> item { LoadingStateCard("Loading API keys...") }
                is UiState.Error -> item { ErrorStateCard(apiKeysState.message, onRetry = onRetryKeys) }
                is UiState.Success -> {
                    val keys = apiKeysState.data
                    if (keys.isEmpty()) {
                        item {
                            EmptyStateCard(
                                title = "No API keys yet",
                                description = "Generate a project API key to ingest crashes and logs.",
                            )
                        }
                    } else {
                        items(keys, key = { it.id }) { k ->
                            BarberGoCard {
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(k.name, style = MaterialTheme.typography.titleMedium)
                                            Text("${k.keyPrefix}...", style = MonoTextStyle, color = TextSecondary)
                                        }
                                        StatusPill(if (k.revokedAt != null) "revoked" else "active")
                                    }
                                    if (isAdmin && k.revokedAt == null) {
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            OutlinedButton(onClick = { pendingRotateId = k.id }) {
                                                Text("Rotate")
                                            }
                                            OutlinedButton(onClick = { pendingRevokeId = k.id }) {
                                                Text("Revoke", color = StatusDanger)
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
    }

    if (revealedRawKey != null) {
        AlertDialog(
            onDismissRequest = onDismissRevealedKey,
            title = { Text("Copy Your New API Key") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        "Store this key securely now. BarberGo hashes API keys with SHA-256 and will never display it again.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                    )
                    Surface(shape = RoundedCornerShape(10.dp), color = BgObsidian) {
                        Text(
                            text = revealedRawKey,
                            style = MonoTextStyle,
                            color = TextPrimary,
                            modifier = Modifier.padding(12.dp),
                        )
                    }
                    if (copiedBanner) {
                        Text("Copied to clipboard", color = StatusSuccess, style = MaterialTheme.typography.bodySmall)
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        clipboard.setText(AnnotatedString(revealedRawKey))
                        copiedBanner = true
                    },
                ) {
                    Icon(Icons.Outlined.ContentCopy, contentDescription = null)
                    Text(" Copy", modifier = Modifier.padding(start = 4.dp))
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        copiedBanner = false
                        onDismissRevealedKey()
                    },
                ) {
                    Text("Done")
                }
            },
        )
    }

    pendingRotateId?.let { id ->
        AlertDialog(
            onDismissRequest = { pendingRotateId = null },
            title = { Text("Rotate API Key?") },
            text = { Text("The existing key will be revoked immediately and replaced with a new key.") },
            confirmButton = {
                Button(
                    onClick = {
                        pendingRotateId = null
                        onRotateApiKey(id)
                    },
                ) { Text("Rotate") }
            },
            dismissButton = {
                TextButton(onClick = { pendingRotateId = null }) { Text("Cancel") }
            },
        )
    }

    pendingRevokeId?.let { id ->
        AlertDialog(
            onDismissRequest = { pendingRevokeId = null },
            title = { Text("Revoke API Key?") },
            text = { Text("Applications using this key will immediately stop being able to send events.") },
            confirmButton = {
                Button(
                    colors = ButtonDefaults.buttonColors(containerColor = StatusDanger),
                    onClick = {
                        pendingRevokeId = null
                        onRevokeApiKey(id)
                    },
                ) { Text("Revoke") }
            },
            dismissButton = {
                TextButton(onClick = { pendingRevokeId = null }) { Text("Cancel") }
            },
        )
    }
}
