package com.barbergo.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.barbergo.app.data.repository.PagedResult
import com.barbergo.app.domain.model.CrashReport
import com.barbergo.app.ui.components.BarberGoCard
import com.barbergo.app.ui.components.EmptyStateCard
import com.barbergo.app.ui.components.ErrorStateCard
import com.barbergo.app.ui.components.LoadingStateCard
import com.barbergo.app.ui.components.StatusPill
import com.barbergo.app.ui.state.UiState
import com.barbergo.app.ui.theme.BgObsidian
import com.barbergo.app.ui.theme.MonoTextStyle
import com.barbergo.app.ui.theme.SurfaceDark
import com.barbergo.app.ui.theme.TextMuted
import com.barbergo.app.ui.theme.TextPrimary
import com.barbergo.app.ui.theme.TextSecondary

private val SEVERITIES = listOf("warning", "error", "fatal")
private val STATUSES = listOf("open", "investigating", "resolved", "ignored")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CrashesScreen(
    state: UiState<PagedResult<CrashReport>>,
    selectedSeverity: String?,
    selectedStatus: String?,
    searchQuery: String,
    isOnline: Boolean,
    onFilterChange: (severity: String?, status: String?, search: String) -> Unit,
    onPageChange: (Int) -> Unit,
    onUpdateStatus: (crashId: String, nextStatus: String, onUpdated: (CrashReport) -> Unit) -> Unit,
    onRetry: () -> Unit,
) {
    var selectedCrash by remember { mutableStateOf<CrashReport?>(null) }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { onFilterChange(selectedSeverity, selectedStatus, it) },
                placeholder = { Text("Search error type or message...") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )

            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                SEVERITIES.forEach { sev ->
                    FilterChip(
                        selected = selectedSeverity == sev,
                        onClick = {
                            onFilterChange(if (selectedSeverity == sev) null else sev, selectedStatus, searchQuery)
                        },
                        label = { Text(sev) },
                    )
                }
                STATUSES.forEach { st ->
                    FilterChip(
                        selected = selectedStatus == st,
                        onClick = {
                            onFilterChange(selectedSeverity, if (selectedStatus == st) null else st, searchQuery)
                        },
                        label = { Text(st) },
                    )
                }
            }
        }

        when (state) {
            UiState.Idle, UiState.Loading -> {
                Column(modifier = Modifier.padding(16.dp)) { LoadingStateCard("Loading crash reports...") }
            }
            is UiState.Error -> {
                Column(modifier = Modifier.padding(16.dp)) { ErrorStateCard(state.message, onRetry = onRetry) }
            }
            is UiState.Success -> {
                val result = state.data
                if (result.items.isEmpty()) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        EmptyStateCard(
                            title = "No crash reports found",
                            description = "Adjust your filters or send crash events via the BarberGo SDK.",
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        items(result.items, key = { it.id }) { crash ->
                            BarberGoCard(onClick = { selectedCrash = crash }) {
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
                                    Text(
                                        text = "${crash.occurrenceCount} occurrences • ${crash.environment} • ${crash.release ?: "unreleased"}",
                                        style = MaterialTheme.typography.bodySmall,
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

    selectedCrash?.let { crash ->
        ModalBottomSheet(
            onDismissRequest = { selectedCrash = null },
            containerColor = SurfaceDark,
            contentColor = TextPrimary,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(crash.errorType, style = MaterialTheme.typography.headlineSmall)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StatusPill(crash.severity)
                    StatusPill(crash.status)
                    StatusPill(crash.environment)
                }
                Text(crash.message, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)

                if (isOnline) {
                    Text("Update Status", style = MaterialTheme.typography.labelMedium, color = TextMuted)
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        STATUSES.forEach { st ->
                            FilterChip(
                                selected = crash.status == st,
                                onClick = {
                                    onUpdateStatus(crash.id, st) { updated ->
                                        selectedCrash = updated
                                    }
                                },
                                label = { Text(st) },
                            )
                        }
                    }
                }

                Text("Stack Trace", style = MaterialTheme.typography.titleMedium)
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = BgObsidian,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = crash.stackTrace ?: "No stack trace provided",
                        style = MonoTextStyle,
                        color = TextPrimary,
                        modifier = Modifier.padding(12.dp),
                    )
                }

                Text("Sanitized Context", style = MaterialTheme.typography.titleMedium)
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = BgObsidian,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = crash.contextJson,
                        style = MonoTextStyle,
                        color = TextSecondary,
                        modifier = Modifier.padding(12.dp),
                    )
                }

                Spacer(modifier = Modifier.height(20.dp))
            }
        }
    }
}

@Composable
fun PaginationRow(
    page: Int,
    totalPages: Int,
    total: Int,
    onPageChange: (Int) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = "Page $page of $totalPages ($total total)",
            style = MaterialTheme.typography.bodySmall,
            color = TextMuted,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(enabled = page > 1, onClick = { onPageChange(page - 1) }) {
                Text("Prev")
            }
            OutlinedButton(enabled = page < totalPages, onClick = { onPageChange(page + 1) }) {
                Text("Next")
            }
        }
    }
}
