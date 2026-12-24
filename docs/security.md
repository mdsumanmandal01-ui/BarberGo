# BarberGo Security & Privacy Architecture

## Implemented Controls

1. **Password Storage**: Uses Node.js `crypto.scrypt` with a 16-byte random salt per user and `crypto.timingSafeEqual` verification.
2. **API Key Storage**: Raw keys (`bg_live_...`) are shown only once on creation or rotation. Only the SHA-256 hash and a short prefix are persisted in PostgreSQL.
3. **Session Management**: Cookie-based sessions (`HttpOnly`, `SameSite=Lax`, `Secure` in production) store only HMAC-SHA256 hashes of session tokens in the `Session` table.
4. **Credential Exclusion in Login Audit Events**: Both the SDK and the API reject/strip raw credential fields (`password`, `passwd`, `otp`, `token`, `sessionToken`, `secret`) and recursively redact sensitive keys in metadata/context objects.
5. **Project-Level Data Isolation**: Every dashboard query requires a valid session and an explicit `ProjectMembership` check. Every ingestion request is bound to the single `projectId` associated with the presented API key.
6. **Payload & Rate Limits**: Ingestion endpoints enforce `MAX_INGEST_BODY_BYTES` (default 256 KB) and per-IP rate limits. Authentication endpoints enforce stricter rate limits.
7. **Data Retention**: Projects configure `retentionDays` (default 90 days), enforced by `retention-worker.ts` and manual `/purge` endpoints.

## Known Limitations

- Rate limiting uses in-memory storage by default; multi-instance deployments should configure a shared Redis store for `@fastify/rate-limit`.
- Alert rules record `lastTriggeredAt` in the database; outbound email/Slack/webhook delivery workers should be connected to your organization's notification provider before production use.
