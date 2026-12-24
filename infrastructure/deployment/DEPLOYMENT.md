# BarberGo Deployment Guide

> **Note**: Do not deploy automatically. Review all environment variables, secrets, and TLS settings before provisioning production infrastructure.

## 1. PostgreSQL Hosting
- Provision PostgreSQL 15+ (managed RDS, Cloud SQL, Neon, or self-hosted).
- Enable TLS (`sslmode=require`) on `DATABASE_URL`.
- Configure automated daily backups and point-in-time recovery.

## 2. Database Migrations
Run production migrations before starting the new API version:
```bash
DATABASE_URL="postgresql://..." npm run db:migrate:deploy
```

## 3. Backend Hosting (`apps/api`)
- Build:
  ```bash
  npm ci
  npm run db:generate
  npm run build --workspace=@barbergo/shared
  npm run build --workspace=@barbergo/api
  ```
- Required environment variables:
  - `NODE_ENV=production`
  - `DATABASE_URL`
  - `SESSION_SECRET` (minimum 32 random bytes)
  - `COOKIE_SECURE=true` (requires HTTPS)
  - `CORS_ORIGIN=https://dashboard.example.com`
- Start: `node apps/api/dist/server.js`

## 4. Frontend Hosting (`apps/dashboard`)
- Set `VITE_API_BASE_URL=https://api.example.com/api/v1` at build time.
- Build static assets: `npm run build --workspace=@barbergo/dashboard`
- Serve `apps/dashboard/dist/` behind Cloudflare, Nginx, Vercel, or S3+CloudFront with SPA fallback (`try_files $uri /index.html`).

## 5. HTTPS, Domain & CORS
- Terminate TLS at your reverse proxy or load balancer (HTTPS required for `COOKIE_SECURE=true`).
- If dashboard and API are on sibling subdomains (e.g. `app.example.com` and `api.example.com`), ensure `CORS_ORIGIN` matches the exact dashboard origin.

## 6. Backup & Data Retention
- Per-project `retentionDays` (default 90) is enforced by `retention-worker.ts` and manual `POST /api/v1/projects/:projectId/purge`.
- Schedule `pg_dump` backups encrypted at rest.
