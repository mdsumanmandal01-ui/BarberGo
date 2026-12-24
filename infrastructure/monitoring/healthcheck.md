# Monitoring & Health Checks

## API Health Endpoint
- `GET /health` returns HTTP `200 OK` with:
  ```json
  {
    "status": "ok",
    "service": "barbergo-api",
    "timestamp": "2026-12-24T00:00:00.000Z"
  }
  ```

## Recommended Probes
- **Liveness**: `GET /health` every 15s (timeout 3s).
- **Database Backup Verification**: Weekly restore test into an isolated staging PostgreSQL instance.
- **Metrics to Monitor**:
  - HTTP 429 rate-limit hits on `/api/v1/auth/*` and `/api/v1/ingest/*`.
  - HTTP 5xx error rate.
  - PostgreSQL connection pool utilization and disk usage.
