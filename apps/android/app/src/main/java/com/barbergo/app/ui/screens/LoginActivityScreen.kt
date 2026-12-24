package com.barbergo.app.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.barbergo.app.data.repository.PagedResult
import com.barbergo.app.domain.model.LoginAuditEvent
import com.barbergo.app.ui.components.BarberGoCard
import com.barbergo.app.ui.components.EmptyStateCard
import com.barbergo.app.ui.components.ErrorStateCard
import com.barbergo.app.ui.components.LoadingStateCard
import com.barbergo.app.ui.components.StatusPill
import com.barbergo.app.ui.state.UiState
import com.barbergo.app.ui.theme.MonoTextStyle
import com.barbergo.app.ui.theme.StatusDanger
import com.barbergo.app.ui.theme.TextMuted
import com.barbergo.app.ui.theme.TextPrimary
import com.barbergo.app.ui.theme.TextSecondary

private val LOGIN_OUTCOMES = listOf(
    "success",
    "failure",
    "mfa_challenge",
    "mfa_failure",
    "locked_out",
    "logout",
)

@Composable
fun LoginActivityScreen(
    state: UiState<PagedResult<LoginAuditEvent>>,
    selectedOutcome: String?,
    searchQuery: String,
    onFilterChange: (outcome: String?, search: String) -> Unit,
    onPageChange: (Int) -> Unit,
    onRetry: () -> Unit,
) {
    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { onFilterChange(selectedOutcome, it) },
                placeholder = { Text("Search actor, IP, or failure reason...") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )

            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                LOGIN_OUTCOMES.forEach { out ->
                    FilterChip(
                        selected = selectedOutcome == out,
                        onClick = {
                            onFilterChange(if (selectedOutcome == out) null else out, searchQuery)
                        },
                        label = { Text(out) },
                    )
                }
            }
        }

        when (state) {
            UiState.Idle, UiState.Loading -> {
                Column(modifier = Modifier.padding(16.dp)) { LoadingStateCard("Loading login audit history...") }
            }
            is UiState.Error -> {
                Column(modifier = Modifier.padding(16.dp)) { ErrorStateCard(state.message, onRetry = onRetry) }
            }
            is UiState.Success -> {
                val result = state.data
                if (result.items.isEmpty()) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        EmptyStateCard(
                            title = "No login audit events",
                            description = "Authentication audit events will appear here.",
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        items(result.items, key = { it.id }) { ev ->
                            BarberGoCard {
                                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Text(
                                            text = ev.actorIdentifier,
                                            style = MonoTextStyle,
                                            color = TextPrimary,
                                        )
                                        StatusPill(ev.outcome)
                                    }
                                    Text(
                                        text = "${ev.authMethod}${ev.ipAddress?.let { " • $it" } ?: ""} • ${ev.environment}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TextSecondary,
                                    )
                                    if (!ev.failureReason.isNullOrBlank()) {
                                        Text(
                                            text = "Reason: ${ev.failureReason}",
                                            style = MonoTextStyle,
                                            color = StatusDanger,
                                        )
                                    }
                                    Text(
                                        text = ev.occurredAt,
                                        style = MonoTextStyle,
                                        color = TextMuted,
                                    )
                                }
                            }
                        }

                        item {
                            PaginationRow(
                                page = result.page,
                                totalPages = result.totalPages,
                                total = result.total,
                                onPageChange = onPageChange,
                            )
                        }
                    }
                }
            }
        }
    }
}
