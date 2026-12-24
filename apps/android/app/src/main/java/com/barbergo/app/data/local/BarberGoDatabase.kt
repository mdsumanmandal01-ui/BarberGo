package com.barbergo.app.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        ProjectEntity::class,
        CrashReportEntity::class,
        ApplicationLogEntity::class,
        LoginEventEntity::class,
    ],
    version = 1,
    exportSchema = false,
)
abstract class BarberGoDatabase : RoomDatabase() {
    abstract fun dao(): BarberGoDao

    suspend fun clearAll() {
        dao().clearProjects()
        dao().clearAllCrashes()
        dao().clearAllLogs()
        dao().clearAllLoginEvents()
    }

    companion object {
        fun create(context: Context): BarberGoDatabase {
            return Room.databaseBuilder(
                context.applicationContext,
                BarberGoDatabase::class.java,
                "barbergo_cache.db",
            ).build()
        }
    }
}
