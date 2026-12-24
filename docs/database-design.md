# BarberGo Database Design

BarberGo uses PostgreSQL with Prisma ORM (`database/prisma/schema.prisma`).

## Entity Relationships

- `Account` 1──* `User`
- `Account` 1──* `Project`
- `User` 1──* `Session`
- `Project` 1──* `ProjectMembership` *──1 `User`
- `Project` 1──* `ApiKey`
- `Project` 1──* `CrashReport`
- `Project` 1──* `ApplicationLog`
- `Project` 1──* `LoginAuditEvent`
- `Project` 1──* `AlertRule`

## Project Isolation & Indexing

Every diagnostic table (`CrashReport`, `ApplicationLog`, `LoginAuditEvent`, `ApiKey`, `AlertRule`) has a required `projectId` foreign key with `ON DELETE CASCADE` and composite indexes starting with `projectId` (e.g. `(projectId, occurredAt DESC)`, `(projectId, status, severity)`).

All API queries scope by `projectId` after verifying the authenticated user's `ProjectMembership` or the ingestion `ApiKey.projectId`.
