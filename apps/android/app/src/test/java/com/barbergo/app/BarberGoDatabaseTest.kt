package com.barbergo.app.data.local

import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class BarberGoDatabaseTest {
    private lateinit var db: BarberGoDatabase
    private lateinit var dao: BarberGoDao

    @Before
    fun setUp() {
        db = Room.inMemoryDatabaseBuilder(
            ApplicationProvider.getApplicationContext(),
            BarberGoDatabase::class.java,
        ).allowMainThreadQueries().build()
        dao = db.dao()
    }

    @After
    fun tearDown() {
        db.close()
    }

    @Test
    fun cachesAndIsolatesProjectDiagnosticRecords() = runTest {
        dao.upsertProjects(
            listOf(
                ProjectEntity("p1", "Alpha", "alpha", "production", 90, "owner", "2026-01-01", "2026-01-01"),
                ProjectEntity("p2", "Beta", "beta", "staging", 30, "viewer", "2026-01-02", "2026-01-02"),
            ),
        )

        dao.upsertCrashes(
            listOf(
                CrashReportEntity("c1", "p1", "TypeError", "Null ref", null, "fatal", "open", "1.0", "production", 3, "{}", "2026-01-01", "2026-01-01"),
                CrashReportEntity("c2", "p2", "IOError", "Timeout", null, "error", "open", "1.0", "staging", 1, "{}", "2026-01-01", "2026-01-01"),
            ),
        )

        dao.upsertLogs(
            listOf(
                ApplicationLogEntity("l1", "p1", "warn", "High latency", "api", "production", "t1", null, "{}", "2026-01-01"),
            ),
        )

        assertEquals(2, dao.observeProjects().first().size)
        assertEquals(1, dao.observeCrashes("p1").first().size)
        assertEquals("c1", dao.observeCrashes("p1").first().first().id)
        assertEquals(1, dao.observeLogs("p1").first().size)
        assertEquals(0, dao.observeLogs("p2").first().size)

        db.clearAll()
        assertEquals(0, dao.observeProjects().first().size)
        assertEquals(0, dao.observeCrashes("p1").first().size)
    }
}
