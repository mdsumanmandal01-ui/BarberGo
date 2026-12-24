# BarberGo Database

BarberGo uses PostgreSQL with Prisma ORM.

## Schema Overview

- `Account`: Top-level organization/workspace.
- `User` & `Session`: Authenticated dashboard users and hashed cookie-backed sessions.
- `Project` & `ProjectMembership`: Isolated diagnostic projects with role-based access (`owner`, `admin`, `member`, `viewer`).
- `ApiKey`: SHA-256 hashed ingestion keys scoped to a single project.
- `CrashReport`: Grouped/individual crash and exception events.
- `ApplicationLog`: Structured application logs.
- `LoginAuditEvent`: Authentication audit trail (no passwords, OTPs, or tokens stored).
- `AlertRule`: Configurable alert thresholds per project.

## Common Commands

```bash
npm run db:generate
npm run db:validate
npm run db:migrate
npm run db:seed
```
