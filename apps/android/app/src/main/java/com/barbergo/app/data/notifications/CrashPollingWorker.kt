package com.barbergo.app.data.notifications

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.barbergo.app.BarberGoApp
import java.util.concurrent.TimeUnit

object CrashNotificationPreferences {
    private const val PREFS_NAME = "barbergo_notification_prefs"
    private const val KEY_ENABLED = "fatal_polling_enabled"
    private const val KEY_LAST_CRASH_ID = "last_notified_crash_id"
    private const val WORK_NAME = "barbergo_fatal_crash_polling"

    fun isEnabled(context: Context): Boolean =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getBoolean(KEY_ENABLED, false)

    fun setEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_ENABLED, enabled)
            .apply()

        val wm = WorkManager.getInstance(context)
        if (enabled) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .setRequiresBatteryNotLow(true)
                .build()
            val request = PeriodicWorkRequestBuilder<CrashPollingWorker>(15, TimeUnit.MINUTES)
                .setConstraints(constraints)
                .build()
            wm.enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request,
            )
        } else {
            wm.cancelUniqueWork(WORK_NAME)
        }
    }

    fun shouldNotifyForCrash(context: Context, crashId: String): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val last = prefs.getString(KEY_LAST_CRASH_ID, null)
        if (last == crashId) return false
        prefs.edit().putString(KEY_LAST_CRASH_ID, crashId).apply()
        return true
    }
}

class CrashPollingWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        if (!CrashNotificationPreferences.isEnabled(applicationContext)) {
            return Result.success()
        }

        val app = applicationContext as? BarberGoApp ?: return Result.success()
        val repo = app.container.repository
        if (!repo.hasValidSession()) return Result.success()
        val projectId = repo.getActiveProjectId() ?: return Result.success()

        return try {
            val result = repo.loadCrashes(
                projectId = projectId,
                page = 1,
                severity = "fatal",
                status = "open",
                isOnline = true,
            )
            val latestFatal = result.items.firstOrNull()
            if (latestFatal != null &&
                CrashNotificationPreferences.shouldNotifyForCrash(applicationContext, latestFatal.id)
            ) {
                postNotification(
                    title = "Fatal Crash: ${latestFatal.errorType}",
                    body = latestFatal.message,
                )
            }
            Result.success()
        } catch (_: Exception) {
            Result.retry()
        }
    }

    private fun postNotification(title: String, body: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                applicationContext,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        val manager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Fatal Crash Polling Alerts",
                NotificationManager.IMPORTANCE_HIGH,
            ).apply {
                description = "Periodic background polling alerts for new fatal crashes"
            }
            manager.createNotificationChannel(channel)
        }

        val notification = NotificationCompat.Builder(applicationContext, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_notify_error)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .build()

        NotificationManagerCompat.from(applicationContext).notify(NOTIFICATION_ID, notification)
    }

    companion object {
        private const val CHANNEL_ID = "barbergo_fatal_crashes"
        private const val NOTIFICATION_ID = 1001
    }
}
