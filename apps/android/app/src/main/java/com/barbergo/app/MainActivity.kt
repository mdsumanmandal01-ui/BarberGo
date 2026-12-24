package com.barbergo.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.viewmodel.compose.viewModel
import com.barbergo.app.ui.BarberGoRoot
import com.barbergo.app.ui.state.MainViewModel
import com.barbergo.app.ui.theme.BarberGoTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val container = (application as BarberGoApp).container

        setContent {
            BarberGoTheme {
                val vm: MainViewModel = viewModel(
                    factory = MainViewModel.Factory(
                        repository = container.repository,
                        connectivityObserver = container.connectivityObserver,
                        defaultApiUrl = BuildConfig.DEFAULT_API_BASE_URL,
                        onServerUrlUpdated = { container.invalidateApiService() },
                    ),
                )
                container.onUnauthorizedHandler = { vm.handleUnauthorized() }
                BarberGoRoot(viewModel = vm)
            }
        }
    }
}
