# AI Content Studio

One idea, six platforms, ready-to-publish content.

A user writes one or two lines. The platform researches the topic, writes a
native post for **LinkedIn, Instagram, X, Facebook, Threads and Reddit**,
checks each one against the platform's rules, scores it, and previews how it
will look in each feed.

## Architecture

A **modular monolith**: one NestJS codebase deployed as two processes, plus a
Next.js web app.

```text
Browser ──> Next.js (apps/web) ──/api/*──> NestJS API (main.api)
                                             │  enqueue           ▲ SSE progress
                                             ▼                    │
                                  Redis (BullMQ, cache, pub/sub) ─┘
                                             ▼
                                  NestJS worker (main.worker)
                                  research → write → review → save
                                             │
                              Gemini (text + Google Search grounding),
                              Tavily (fallback search), PostgreSQL
```

- Business modules live in `apps/api/src/modules/*`. A module is imported only
  through its `index.ts` and owns its own tables (enforced by ESLint).
- Vendors sit behind ports in `apps/api/src/platform/ai`. Adapters live in
  `apps/api/src/integrations/*`.
- Credits are reserved before a run starts, committed on success and refunded
  on any failure.

The [decision records](docs/adr) explain the main choices.

## Repository layout

```text
apps/
  api/    NestJS API + worker (Prisma schema in prisma/schema/*.prisma)
  web/    Next.js App Router dashboard
packages/
  contracts/       Zod schemas shared by web and API
  platform-rules/  per-platform limits, counting, validation, composer links
  prompts/         versioned prompts and parsers
infra/    docker compose for local services, production Dockerfiles
docs/     ADRs and runbooks
```

## Getting started

Requirements: Node 22.12+, pnpm 10, Docker.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env          # add GEMINI_API_KEY (and TAVILY_API_KEY)
cp apps/web/.env.example apps/web/.env.local
pnpm infra:up                                   # Postgres, Redis, MinIO, Mailpit
pnpm db:generate
pnpm --filter @acs/api exec prisma migrate dev --name init
pnpm db:seed                                    # free / pro / team plans
pnpm dev                                        # web :3000, API :4000 (worker in-process)
```

Open <http://localhost:3000>, create an account and a workspace, and
create your first posts.

- Without `RESEND_API_KEY`, emails (such as the verification link) are
  printed to the API log.
- `REQUIRE_EMAIL_VERIFICATION=false` in the example env lets you generate
  posts before verifying.
- Without `GEMINI_API_KEY`, runs fail with a clear "not configured" message,
  and the credits are refunded.

## UI-only mode (dummy data, no backend)

Use this to see and work on the UI without Postgres, Redis or AI keys:

```bash
pnpm install
pnpm dev:ui          # http://localhost:3000
```

It sets `NEXT_PUBLIC_MOCK_API=true`. The app then answers API calls in the
browser from dummy JSON in `apps/web/src/mocks/`:

- one signed-in user, an "Obsio Solutions" workspace on Pro, a brand, and
  five ideas, one of them failed
- one run in progress when the page loads
- new ideas step through queued → researching → writing → reviewing →
  ready in about 10 seconds
- edits and new brands are kept in memory until you reload

The mock code is loaded with a dynamic import, so it never ships in a
normal build.

## Scripts

| Command                                      | What it does                                          |
| -------------------------------------------- | ----------------------------------------------------- |
| `pnpm dev`                                   | Runs all apps and packages in watch mode              |
| `pnpm build`                                 | Builds everything                                     |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Quality gates (also run in CI)                        |
| `pnpm format`                                | Prettier                                              |
| `pnpm db:migrate` / `pnpm db:seed`           | Prisma migrations and seed                            |
| `pnpm --filter @acs/api dev:worker`          | Runs the worker as its own process (as in production) |

## Production

- `infra/docker/api.Dockerfile` builds one image. Run it twice:
  `node dist/main.api.js` and `node dist/main.worker.js`.
- The web app deploys to Vercel. `infra/docker/web.Dockerfile` is for
  container hosts.
- Required env and the production safety checks are in
  `apps/api/src/platform/config/env.ts`. The app refuses to start when
  they fail.
