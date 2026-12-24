# BarberGo

BarberGo is a central application diagnostics and monitoring platform for collecting and inspecting:

- **Crash Reports & Errors**: Unhandled exceptions, stack traces, release versions, and environment metadata.
- **Application Logs**: Structured log streams with severity filtering and search.
- **Login & Authentication Audit Events**: Sign-in successes, failures, MFA challenges, and lockouts without storing raw credentials.

> Note: BarberGo is a developer diagnostics and monitoring platform (not a salon or booking application).

## Architecture

- `apps/api`: Fastify + TypeScript + Prisma REST API
- `apps/dashboard`: React + TypeScript + Vite monitoring dashboard
- `packages/sdk`: TypeScript diagnostics SDK (`@barbergo/sdk`)
- `packages/shared`: Shared Zod validation schemas & types (`@barbergo/shared`)
- `database`: PostgreSQL Prisma schema, migrations, and seed data

## Quick Start

1. Copy `.env.example` to `.env` and configure `DATABASE_URL` and `SESSION_SECRET`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Generate Prisma client and apply migrations:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
4. Start the API and dashboard in separate terminals:
   ```bash
   npm run dev:api
   npm run dev:dashboard
   ```

## Documentation

- [Architecture](docs/architecture.md)
- [API Reference](docs/api-reference.md)
- [SDK Guide](docs/sdk-guide.md)
- [Database Design](docs/database-design.md)
- [Security](docs/security.md)
