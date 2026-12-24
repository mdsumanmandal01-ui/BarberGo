package com.barbergo.app.data.remote

import com.barbergo.app.data.security.SecureSessionStore
import okhttp3.Interceptor
import okhttp3.Response

class AuthInterceptor(
    private val sessionStore: SecureSessionStore,
    private val onUnauthorized: () -> Unit = {},
) : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val original = chain.request()
        val token = sessionStore.getValidToken()

        val builder = original.newBuilder()
            .header("x-client-type", "mobile")

        if (!token.isNullOrBlank()) {
            builder.header("Authorization", "Bearer $token")
        }

        val response = chain.proceed(builder.build())
        if (response.code == 401 && !original.url.encodedPath.endsWith("/auth/login")) {
            sessionStore.clearSession()
            onUnauthorized()
        }
        return response
    }
}
