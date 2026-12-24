package com.barbergo.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import com.barbergo.app.domain.model.Project
import com.barbergo.app.domain.model.ProjectMember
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
import com.barbergo.app.ui.theme.TextPrimary
import com.barbergo.app.ui.theme.TextSecondary

@Composable
fun UsersScreen(
    activeProject: Project?,
    membersState: UiState<List<ProjectMember>>,
    feedbackMessage: String?,
    errorMessage: String?,
    onBack: () -> Unit,
    onAddMember: (email: String, role: String) -> Unit,
    onRemoveMember: (userId: String) -> Unit,
    onRetry: () -> Unit,
) {
    var email by remember { mutableStateOf("") }
    var selectedRole by remember { mutableStateOf("member") }
    var pendingRemove by remember { mutableStateOf<ProjectMember?>(null) }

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
                Text("Users & Access", style = MaterialTheme.typography.headlineSmall)
            }
        }

        if (!errorMessage.isNullOrBlank()) {
            item { BarberGoCard { Text(errorMessage, color = StatusDanger, style = MaterialTheme.typography.bodySmall) } }
        }
        if (!feedbackMessage.isNullOrBlank()) {
            item { BarberGoCard { Text(feedbackMessage, color = StatusSuccess, style = MaterialTheme.typography.bodySmall) } }
        }

        if (activeProject == null) {
            item {
                EmptyStateCard(
                    title = "No project selected",
                    description = "Select or create a project first to manage team access.",
                )
            }
            return@LazyColumn
        }

        if (isAdmin) {
            item {
                BarberGoCard {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Add Project Member", style = MaterialTheme.typography.titleMedium)
                        OutlinedTextField(
                            value = email,
                            onValueChange = { email = it },
                            label = { Text("Registered User Email (same account)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("viewer", "member", "admin").forEach { role ->
                                FilterChip(
                                    selected = selectedRole == role,
                                    onClick = { selectedRole = role },
                                    label = { Text(role) },
                                )
                            }
                        }
                        Button(
                            onClick = {
                                onAddMember(email, selectedRole)
                                email = ""
                            },
                            enabled = email.contains("@"),
                            colors = ButtonDefaults.buttonColors(containerColor = PrimaryBlue),
                            shape = RoundedCornerShape(10.dp),
                        ) {
                            Text("Add Member")
                        }
                    }
                }
            }
        }

        when (membersState) {
            UiState.Idle, UiState.Loading -> item { LoadingStateCard("Loading members...") }
            is UiState.Error -> item { ErrorStateCard(membersState.message, onRetry = onRetry) }
            is UiState.Success -> {
                val members = membersState.data
                if (members.isEmpty()) {
                    item { EmptyStateCard("No members", "Add users to collaborate on this project.") }
                } else {
                    items(members, key = { it.id }) { m ->
                        BarberGoCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(m.name, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                    Text(m.email, style = MonoTextStyle, color = TextSecondary)
                                }
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    StatusPill(m.role)
                                    if (isAdmin && m.role != "owner") {
                                        OutlinedButton(onClick = { pendingRemove = m }) {
                                            Text("Remove", color = StatusDanger)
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

    pendingRemove?.let { member ->
        AlertDialog(
            onDismissRequest = { pendingRemove = null },
            title = { Text("Remove Member?") },
            text = { Text("Revoke ${member.email}'s access to ${activeProject?.name ?: "this project"}?") },
            confirmButton = {
                Button(
                    colors = ButtonDefaults.buttonColors(containerColor = StatusDanger),
                    onClick = {
                        pendingRemove = null
                        onRemoveMember(member.userId)
                    },
                ) { Text("Remove") }
            },
            dismissButton = {
                TextButton(onClick = { pendingRemove = null }) { Text("Cancel") }
            },
        )
    }
}
