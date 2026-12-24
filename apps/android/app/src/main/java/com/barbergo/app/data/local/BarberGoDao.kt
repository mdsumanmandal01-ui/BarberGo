package com.barbergo.app.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface BarberGoDao {
    @Query("SELECT * FROM projects ORDER BY createdAt ASC")
    fun observeProjects(): Flow<List<ProjectEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertProjects(items: List<ProjectEntity>)

    @Query("DELETE FROM projects")
    suspend fun clearProjects()

    @Query("SELECT * FROM crash_reports WHERE projectId = :projectId ORDER BY lastSeenAt DESC")
    fun observeCrashes(projectId: String): Flow<List<CrashReportEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCrashes(items: List<CrashReportEntity>)

    @Query("DELETE FROM crash_reports WHERE projectId = :projectId")
    suspend fun clearCrashesForProject(projectId: String)

    @Query("SELECT * FROM application_logs WHERE projectId = :projectId ORDER BY timestamp DESC")
    fun observeLogs(projectId: String): Flow<List<ApplicationLogEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertLogs(items: List<ApplicationLogEntity>)

    @Query("DELETE FROM application_logs WHERE projectId = :projectId")
    suspend fun clearLogsForProject(projectId: String)

    @Query("SELECT * FROM login_events WHERE projectId = :projectId ORDER BY occurredAt DESC")
    fun observeLoginEvents(projectId: String): Flow<List<LoginEventEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertLoginEvents(items: List<LoginEventEntity>)

    @Query("DELETE FROM login_events WHERE projectId = :projectId")
    suspend fun clearLoginEventsForProject(projectId: String)

    @Query("DELETE FROM crash_reports")
    suspend fun clearAllCrashes()

    @Query("DELETE FROM application_logs")
    suspend fun clearAllLogs()

    @Query("DELETE FROM login_events")
    suspend fun clearAllLoginEvents()
}
