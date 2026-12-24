package com.barbergo.app.data.remote

import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

interface BarberGoApiService {
    @POST("auth/login")
    suspend fun login(@Body body: LoginRequest): AuthResponseDto

    @POST("auth/register")
    suspend fun register(@Body body: RegisterRequest): AuthResponseDto

    @POST("auth/logout")
    suspend fun logout(): SuccessResponse

    @GET("auth/me")
    suspend fun me(): AuthResponseDto

    @PATCH("auth/profile")
    suspend fun updateProfile(@Body body: UpdateProfileRequest): AuthResponseDto

    @GET("projects")
    suspend fun getProjects(): ProjectsListResponse

    @POST("projects")
    suspend fun createProject(@Body body: CreateProjectRequest): ProjectResponse

    @PATCH("projects/{projectId}")
    suspend fun updateProject(
        @Path("projectId") projectId: String,
        @Body body: UpdateProjectRequest,
    ): ProjectResponse

    @GET("projects/{projectId}/overview")
    suspend fun getOverview(@Path("projectId") projectId: String): OverviewResponse

    @GET("projects/{projectId}/crashes")
    suspend fun getCrashes(
        @Path("projectId") projectId: String,
        @Query("page") page: Int = 1,
        @Query("pageSize") pageSize: Int = 25,
        @Query("severity") severity: String? = null,
        @Query("status") status: String? = null,
        @Query("search") search: String? = null,
    ): PaginatedCrashesResponse

    @PATCH("projects/{projectId}/crashes/{crashId}")
    suspend fun updateCrashStatus(
        @Path("projectId") projectId: String,
        @Path("crashId") crashId: String,
        @Body body: UpdateCrashStatusRequest,
    ): CrashResponse

    @GET("projects/{projectId}/logs")
    suspend fun getLogs(
        @Path("projectId") projectId: String,
        @Query("page") page: Int = 1,
        @Query("pageSize") pageSize: Int = 25,
        @Query("level") level: String? = null,
        @Query("service") service: String? = null,
        @Query("search") search: String? = null,
    ): PaginatedLogsResponse

    @GET("projects/{projectId}/login-events")
    suspend fun getLoginEvents(
        @Path("projectId") projectId: String,
        @Query("page") page: Int = 1,
        @Query("pageSize") pageSize: Int = 25,
        @Query("outcome") outcome: String? = null,
        @Query("search") search: String? = null,
    ): PaginatedLoginEventsResponse

    @GET("projects/{projectId}/api-keys")
    suspend fun getApiKeys(@Path("projectId") projectId: String): ApiKeysListResponse

    @POST("projects/{projectId}/api-keys")
    suspend fun createApiKey(
        @Path("projectId") projectId: String,
        @Body body: CreateApiKeyRequest,
    ): CreateApiKeyResponse

    @POST("projects/{projectId}/api-keys/{keyId}/rotate")
    suspend fun rotateApiKey(
        @Path("projectId") projectId: String,
        @Path("keyId") keyId: String,
    ): CreateApiKeyResponse

    @POST("projects/{projectId}/api-keys/{keyId}/revoke")
    suspend fun revokeApiKey(
        @Path("projectId") projectId: String,
        @Path("keyId") keyId: String,
    ): SuccessResponse

    @GET("projects/{projectId}/members")
    suspend fun getMembers(@Path("projectId") projectId: String): MembersListResponse

    @POST("projects/{projectId}/members")
    suspend fun addMember(
        @Path("projectId") projectId: String,
        @Body body: AddMemberRequest,
    ): SuccessResponse

    @DELETE("projects/{projectId}/members/{userId}")
    suspend fun removeMember(
        @Path("projectId") projectId: String,
        @Path("userId") userId: String,
    ): SuccessResponse

    @GET("projects/{projectId}/alerts")
    suspend fun getAlerts(@Path("projectId") projectId: String): AlertsListResponse

    @POST("projects/{projectId}/alerts")
    suspend fun createAlert(
        @Path("projectId") projectId: String,
        @Body body: CreateAlertRuleRequest,
    ): SuccessResponse

    @PATCH("projects/{projectId}/alerts/{alertId}")
    suspend fun toggleAlert(
        @Path("projectId") projectId: String,
        @Path("alertId") alertId: String,
        @Body body: ToggleAlertRequest,
    ): SuccessResponse

    @DELETE("projects/{projectId}/alerts/{alertId}")
    suspend fun deleteAlert(
        @Path("projectId") projectId: String,
        @Path("alertId") alertId: String,
    ): SuccessResponse

    @POST("projects/{projectId}/purge")
    suspend fun purgeProject(@Path("projectId") projectId: String): PurgeResponse
}
