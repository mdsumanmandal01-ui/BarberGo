package com.barbergo.app.ui.screens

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
import androidx.compose.ui.unit.dp
import com.barbergo.app.data.repository.PagedResult
import com.barbergo.app.domain.model.ApplicationLog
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

private val LOG_LEVELS = listOf("debug", "info", "warn", "error", "fatal")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LogsScreen(
    state: UiState<PagedResult<ApplicationLog>>,
    selectedLevel: String?,
    serviceQuery: String,
    searchQuery: String,
    onFilterChange: (level: String?, service: String, search: String) -> Unit,
    onPageChange: (Int) -> Unit,
    onRetry: () -> Unit,
) {
    var selectedLog by remember { mutableStateOf<ApplicationLog?>(null) }

    Column(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { onFilterChange(selectedLevel, serviceQuery, it) },
                    placeholder = { Text("Search message / traceId...") },
                    singleLine = true,
                    modifier = Modifier.weight(1.4f),
                )
                OutlinedTextField(
                    value = serviceQuery,
                    onValueChange = { onFilterChange(selectedLevel, it, searchQuery) },
                    placeholder = { Text("Service") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
            }

            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                LOG_LEVELS.forEach { lvl ->
                    FilterChip(
                        selected = selectedLevel == lvl,
                        onClick = {
                            onFilterChange(if (selectedLevel == lvl) null else lvl, serviceQuery, searchQuery)
                        },
                        label = { Text(lvl) },
                    )
                }
            }
        }

        when (state) {
            UiState.Idle, UiState.Loading -> {
                Column(modifier = Modifier.padding(16.dp)) { LoadingStateCard("Loading application logs...") }
            }
            is UiState.Error -> {
                Column(modifier = Modifier.padding(16.dp)) { ErrorStateCard(state.message, onRetry = onRetry) }
            }
            is UiState.Success -> {
                val result = state.data
                if (result.items.isEmpty()) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        EmptyStateCard(
                            title = "No logs recorded",
                            description = "Application logs sent by your services will appear here.",
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        items(result.items, key = { it.id }) { log ->
                            BarberGoCard(onClick = { selectedLog = log }) {
                                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        StatusPill(log.level)
                                        Text(
                                            text = log.service ?: "unknown-service",
                                            style = MonoTextStyle,
                                            color = TextSecondary,
                                        )
                                    }
                                    Text(
                                        text = log.message,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = TextPrimary,
                                    )
                                    Text(
                                        text = "${log.timestamp}${log.traceId?.let { " • trace:$it" } ?: ""}",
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

    selectedLog?.let { log ->
        ModalBottomSheet(
            onDismissRequest = { selectedLog = null },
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
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StatusPill(log.level)
                    StatusPill(log.service ?: "unknown")
                    StatusPill(log.environment)
                }
                Text(log.message, style = MaterialTheme.typography.bodyMedium)
                if (!log.traceId.isNullOrBlank()) {
                    Text("Trace ID: ${log.traceId}", style = MonoTextStyle, color = TextSecondary)
                }
                Text("Structured Context", style = MaterialTheme.typography.titleMedium)
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = BgObsidian,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = log.contextJson,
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
