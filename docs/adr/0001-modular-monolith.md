# 0001. Modular monolith, one image with two processes

- Status: accepted
- Date: 2026-12-10

## Context

V1 targets 10K free and 1K paid users, roughly 84K generation runs a month.
At that scale the limits are AI cost and provider quotas, not compute. The
team is small, so microservices would add operational cost without benefit.

## Decision

- One NestJS codebase with two entry points:
  - `main.api.ts` serves HTTP and SSE.
  - `main.worker.ts` runs BullMQ processors.
- Both are built into one Docker image and scaled separately.
- Business code is split into modules under `apps/api/src/modules/*`:
  - other code imports a module only through its `index.ts`
  - each module reads and writes only its own tables
  - cross-module references are plain UUID columns with no Prisma relation
- Vendors are reached only through ports (`platform/ai`, `platform/email`).

ESLint (`eslint-plugin-boundaries`) enforces the import rules.

## Consequences

- One deploy, one database, simple local development (`WORKER_IN_PROCESS=true`).
- Extracting a module later means deploying it separately and replacing
  in-process calls with a client that has the same interface.
- No database-level foreign keys across modules. Services check existence
  where it matters, for example brand ownership when starting a run.
