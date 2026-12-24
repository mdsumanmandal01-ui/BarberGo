package com.barbergo.app

import android.app.Application
import com.barbergo.app.data.local.BarberGoDatabase
import com.barbergo.app.data.network.ConnectivityObserver
import com.barbergo.app.data.remote.BarberGoApiService
import com.barbergo.app.data.remote.NetworkClientFactory
import com.barbergo.app.data.security.KeystoreCryptoManager
import com.barbergo.app.data.security.SecureSessionStore
import java.io.File

class AppContainer(application: Application) {
    val sessionStore = SecureSessionStore(
        storageFile = File(application.filesDir, "barbergo_secure_session.bin"),
        cryptoEngine = KeystoreCryptoManager(),
    )
    val database = BarberGoDatabase.create(application)
    val connectivityObserver = ConnectivityObserver(application)

    fun apiService(onUnauthorized: () -> Unit = {}): BarberGoApiService {
        val baseUrl = sessionStore.getApiBaseUrl() ?: BuildConfig.DEFAULT_API_BASE_URL
        return NetworkClientFactory.create(baseUrl, sessionStore, onUnauthorized)
    }
}

class BarberGoApp : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
