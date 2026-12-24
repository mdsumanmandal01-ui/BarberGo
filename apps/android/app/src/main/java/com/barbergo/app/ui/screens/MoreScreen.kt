package com.barbergo.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.Folder
import androidx.compose.material.icons.outlined.Group
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import com.barbergo.app.domain.model.Project
import com.barbergo.app.domain.model.User
import com.barbergo.app.ui.components.BarberGoCard
import com.barbergo.app.ui.components.StatusPill
import com.barbergo.app.ui.theme.PrimaryBlue
import com.barbergo.app.ui.theme.StatusDanger
import com.barbergo.app.ui.theme.TextMuted
import com.barbergo.app.ui.theme.TextPrimary
import com.barbergo.app.ui.theme.TextSecondary

@Composable
fun MoreScreen(
    user: User?,
    activeProject: Project?,
    onOpenProjectsKeys: () -> Unit,
    onOpenUsers: () -> Unit,
    onOpenAlerts: () -> Unit,
    onOpenSettings: () -> Unit,
    onLogout: () -> Unit,
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("Workspace & Management", style = MaterialTheme.typography.headlineSmall)
        }

        item {
            BarberGoCard {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = user?.name ?: "Signed in user",
                        style = MaterialTheme.typography.titleMedium,
                        color = TextPrimary,
                    )
                    Text(
                        text = "${user?.email ?: ""} • ${user?.accountName ?: ""}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                    )
                    if (activeProject != null) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(
                                text = "Active: ${activeProject.name}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextMuted,
                            )
                            StatusPill(activeProject.role)
                        }
                    }
                }
            }
        }

        item {
            HubNavigationCard(
                icon = Icons.Outlined.Folder,
                title = "Projects & API Keys",
                subtitle = "Create projects, generate, rotate & revoke ingestion keys",
                onClick = onOpenProjectsKeys,
            )
        }

        item {
            HubNavigationCard(
                icon = Icons.Outlined.Group,
                title = "Users & Access",
                subtitle = "Invite team members and manage project roles",
                onClick = onOpenUsers,
            )
        }

        item {
            HubNavigationCard(
                icon = Icons.Outlined.NotificationsActive,
                title = "Alerts",
                subtitle = "Configure threshold rules for crashes and login spikes",
                onClick = onOpenAlerts,
            )
        }

        item {
            HubNavigationCard(
                icon = Icons.Outlined.Settings,
                title = "Settings & Data Retention",
                subtitle = "Profile, retention purge & periodic polling notifications",
                onClick = onOpenSettings,
            )
        }

        item {
            Spacer(modifier = Modifier.height(8.dp))
            Button(
                onClick = onLogout,
                colors = ButtonDefaults.buttonColors(containerColor = StatusDanger),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Outlined.Logout,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp),
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text("Sign Out")
            }
        }
    }
}

@Composable
private fun HubNavigationCard(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: (() -> Unit)?,
) {
    BarberGoCard(onClick = onClick) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = if (onClick != null) PrimaryBlue else TextMuted,
                modifier = Modifier.size(24.dp),
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                Text(subtitle, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
            }
        }
    }
}
