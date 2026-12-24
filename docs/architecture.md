# BarberGo Architecture

BarberGo is a monorepo application diagnostics and monitoring platform built with npm workspaces.

## Components

1. **Dashboard (`apps/dashboard`)**
   - React 19 + TypeScript + Vite SPA.
   - Communicates with the REST API using HttpOnly cookie-backed sessions (`credentials: 'include'`).
   - Provides project switching, crash report inspection, structured log filtering, login audit viewer, API key management, user access control, alert rules, and retention settings.

2. **Backend API (`apps/api`)**
   - Fastify + TypeScript + Prisma REST API.
   - Exposes `/api/v1/auth/*`, `/api/v1/projects/*`, and `/api/v1/ingest/*`.
   - Enforces Zod request validation, per-route rate limiting, payload size limits, and strict project-level isolation.
   - Includes a scheduled retention purge worker (`src/workers/retention-worker.ts`).

3. **TypeScript SDK (`packages/sdk`)**
   - Reusable client (`@barbergo/sdk`) for external applications.
   - Handles timeout (`AbortController`), bounded retries, client-side sanitization, and schema validation.

4. **Shared Package (`packages/shared`)**
   - Single source of truth for Zod schemas, constants, and TypeScript types shared across API, SDK, and Dashboard.

5. **Database (`database/prisma`)**
   - PostgreSQL schema and migrations managed via Prisma.
