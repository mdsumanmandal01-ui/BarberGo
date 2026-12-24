# Contributing to BarberGo

## Workspace Structure

- `apps/api`: Fastify REST API and diagnostic ingestion service.
- `apps/dashboard`: React + TypeScript + Vite web dashboard.
- `packages/shared`: Shared Zod schemas, TypeScript types, and constants.
- `packages/sdk`: TypeScript client SDK for external applications.
- `database`: Prisma schema, migrations, and local development seed script.

## Development Commands

```bash
npm install
npm run db:generate
npm run typecheck
npm run test
npm run build
```

## Pull Request Guidelines

1. Ensure `npm run typecheck`, `npm run test`, and `npm run build` pass.
2. Never commit `.env` files, API keys, or credentials.
3. Add tests for new ingestion rules, authorization checks, or UI workflows.
4. Keep project-level data isolation intact on all queries and mutations.
