# BarberGo REST API Reference

Base URL: `/api/v1`

## Health Check
- `GET /health` — Returns service health status.

## Authentication (Cookie Session)
- `POST /auth/register` — Register user and workspace; sets `barbergo_session` HttpOnly cookie.
- `POST /auth/login` — Authenticate with email/password; sets `barbergo_session` cookie.
- `POST /auth/logout` — Revoke session and clear cookie.
- `GET /auth/me` — Return current authenticated user.
- `PATCH /auth/profile` — Update user display name.
- `POST /auth/password` — Change password and revoke other active sessions.

## Projects & API Keys (Session Required + Project Role)
- `GET /projects` — List projects the user belongs to.
- `POST /projects` — Create a new isolated project.
- `GET /projects/:projectId` — Get project details (`viewer+`).
- `PATCH /projects/:projectId` — Update project settings (`admin+`).
- `DELETE /projects/:projectId` — Delete project (`owner`).
- `GET /projects/:projectId/overview` — 24h diagnostic metrics (`viewer+`).
- `POST /projects/:projectId/purge` — Trigger retention purge (`admin+`).
- `GET /projects/:projectId/api-keys` — List API key metadata (`viewer+`).
- `POST /projects/:projectId/api-keys` — Create API key; returns `rawKey` once (`admin+`).
- `POST /projects/:projectId/api-keys/:keyId/rotate` — Revoke old key and issue replacement (`admin+`).
- `POST /projects/:projectId/api-keys/:keyId/revoke` — Revoke key (`admin+`).

## Diagnostic Querying (Session Required + Project Role)
- `GET /projects/:projectId/crashes` — Paginated, filterable crash reports (`viewer+`).
- `GET /projects/:projectId/crashes/:crashId` — Crash detail (`viewer+`).
- `PATCH /projects/:projectId/crashes/:crashId` — Update crash status (`member+`).
- `DELETE /projects/:projectId/crashes/:crashId` — Delete crash (`admin+`).
- `GET /projects/:projectId/logs` — Paginated, filterable application logs (`viewer+`).
- `DELETE /projects/:projectId/logs/:logId` — Delete log (`admin+`).
- `GET /projects/:projectId/login-events` — Paginated, filterable login audit events (`viewer+`).
- `DELETE /projects/:projectId/login-events/:eventId` — Delete login event (`admin+`).

## Members & Alerts
- `GET /projects/:projectId/members` / `POST` / `PATCH /:userId` / `DELETE /:userId`
- `GET /projects/:projectId/alerts` / `POST` / `PATCH /:alertId` / `DELETE /:alertId`

## Ingestion (Project API Key Required: `x-barbergo-key` or `Authorization: Bearer <key>`)
- `POST /ingest/crashes` — Submit crash/error report (202 Accepted).
- `POST /ingest/logs` — Submit application log (202 Accepted).
- `POST /ingest/login-events` — Submit login audit event (202 Accepted).
