package com.barbergo.app.ui.screens

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.barbergo.app.data.notifications.CrashNotificationPreferences
import com.barbergo.app.domain.model.Project
import com.barbergo.app.domain.model.User
import com.barbergo.app.ui.components.BarberGoCard
import com.barbergo.app.ui.theme.PrimaryBlue
import com.barbergo.app.ui.theme.StatusDanger
import com.barbergo.app.ui.theme.StatusSuccess
import com.barbergo.app.ui.theme.TextMuted
import com.barbergo.app.ui.theme.TextSecondary

@Composable
fun SettingsScreen(
    user: User?,
    activeProject: Project?,
    feedbackMessage: String?,
    errorMessage: String?,
    onBack: () -> Unit,
    onSaveProfile: (name: String) -> Unit,
    onSaveProjectSettings: (name: String, env: String, retentionDays: Int) -> Unit,
    onPurgeData: () -> Unit,
    onLogout: () -> Unit,
) {
    val context = LocalContext.current
    var profileName by remember(user?.name) { mutableStateOf(user?.name ?: "") }
    var projName by remember(activeProject?.id) { mutableStateOf(activeProject?.name ?: "") }
    var projEnv by remember(activeProject?.id) { mutableStateOf(activeProject?.environment ?: "production") }
    var retentionText by remember(activeProject?.id) {
        mutableStateOf((activeProject?.retentionDays ?: 90).toString())
    }
    var pollingEnabled by remember { mutableStateOf(CrashNotificationPreferences.isEnabled(context)) }
    var confirmPurge by remember { mutableStateOf(false) }

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            pollingEnabled = true
            CrashNotificationPreferences.setEnabled(context, true)
        } else {
            pollingEnabled = false
            CrashNotificationPreferences.setEnabled(context, false)
        }
    }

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
                Text("Settings & Retention", style = MaterialTheme.typography.headlineSmall)
            }
        }

        if (!errorMessage.isNullOrBlank()) {
            item { BarberGoCard { Text(errorMessage, color = StatusDanger, style = MaterialTheme.typography.bodySmall) } }
        }
        if (!feedbackMessage.isNullOrBlank()) {
            item { BarberGoCard { Text(feedbackMessage, color = StatusSuccess, style = MaterialTheme.typography.bodySmall) } }
        }

        item {
            BarberGoCard {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Account Profile", style = MaterialTheme.typography.titleMedium)
                    Text(user?.email ?: "", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                    OutlinedTextField(
                        value = profileName,
                        onValueChange = { profileName = it },
                        label = { Text("Display Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Button(
                        onClick = { onSaveProfile(profileName) },
                        enabled = profileName.trim().length >= 2,
                        colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Text("Save Profile")
                    }
                }
            }
        }

        item {
            BarberGoCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Fatal Crash Notifications", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "Periodic background polling (every 15 min via WorkManager when connected and battery is not low — not real-time push).",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted,
                        )
                    }
                    Switch(
                        checked = pollingEnabled,
                        onCheckedChange = { wantEnable ->
                            if (wantEnable && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                            } else {
                                pollingEnabled = wantEnable
                                CrashNotificationPreferences.setEnabled(context, wantEnable)
                            }
                        },
                    )
                }
            }
        }

        if (activeProject != null && isAdmin) {
            item {
                BarberGoCard {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Project & Data Retention", style = MaterialTheme.typography.titleMedium)
                        OutlinedTextField(
                            value = projName,
                            onValueChange = { projName = it },
                            label = { Text("Project Name") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        OutlinedTextField(
                            value = projEnv,
                            onValueChange = { projEnv = it },
                            label = { Text("Environment") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        OutlinedTextField(
                            value = retentionText,
                            onValueChange = { retentionText = it.filter(Char::isDigit) },
                            label = { Text("Retention Period (days)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = {
                                    onSaveProjectSettings(
                                        projName,
                                        projEnv,
                                        retentionText.toIntOrNull()?.coerceIn(1, 3650) ?: 90,
                                    )
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                                shape = RoundedCornerShape(10.dp),
                            ) {
                                Text("Save Settings")
                            }
                            OutlinedButton(onClick = { confirmPurge = true }) {
                                Text("Purge Expired Data", color = StatusDanger)
                            }
                        }
                    }
                }
            }
        }

        item {
            Button(
                onClick = onLogout,
                colors = ButtonDefaults.buttonColors(containerColor = StatusDanger),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
            ) {
                Text("Sign Out")
            }
        }
    }

    if (confirmPurge) {
        AlertDialog(
            onDismissRequest = { confirmPurge = false },
            title = { Text("Purge Expired Data?") },
            text = {
                Text("Delete crashes, logs, and login events older than ${activeProject?.retentionDays ?: 90} days for ${activeProject?.name}?")
            },
            confirmButton = {
                Button(
                    colors = ButtonDefaults.buttonColors(containerColor = StatusDanger),
                    onClick = {
                        confirmPurge = false
                        onPurgeData()
                    },
                ) { Text("Purge Now") }
            },
            dismissButton = {
                TextButton(onClick = { confirmPurge = false }) { Text("Cancel") }
            },
        )
    }
}
