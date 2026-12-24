package com.barbergo.app.data.local

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(tableName = "projects")
data class ProjectEntity(
    @PrimaryKey val id: String,
    val name: String,
    val slug: String,
    val environment: String,
    val retentionDays: Int,
    val role: String,
    val createdAt: String,
    val updatedAt: String,
)

@Entity(
    tableName = "crash_reports",
    indices = [Index(value = ["projectId"])],
)
data class CrashReportEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val errorType: String,
    val message: String,
    val stackTrace: String?,
    val severity: String,
    val status: String,
    val release: String?,
    val environment: String,
    val occurrenceCount: Int,
    val contextJson: String,
    val occurredAt: String,
    val lastSeenAt: String,
)

@Entity(
    tableName = "application_logs",
    indices = [Index(value = ["projectId"])],
)
data class ApplicationLogEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val level: String,
    val message: String,
    val service: String?,
    val environment: String,
    val traceId: String?,
    val requestId: String?,
    val contextJson: String,
    val timestamp: String,
)

@Entity(
    tableName = "login_events",
    indices = [Index(value = ["projectId"])],
)
data class LoginEventEntity(
    @PrimaryKey val id: String,
    val projectId: String,
    val outcome: String,
    val actorIdentifier: String,
    val authMethod: String,
    val ipAddress: String?,
    val failureReason: String?,
    val environment: String,
    val occurredAt: String,
)
