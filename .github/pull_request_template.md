## What

<!-- One or two sentences on the change. -->

## Why

<!-- The problem or the plan item this addresses. -->

## How to test

- [ ] `pnpm lint && pnpm typecheck && pnpm test`
- [ ] Manual steps:

## Checklist

- [ ] New tables carry `workspace_id` and every query is scoped by it
- [ ] AI calls go through a port and record usage
- [ ] Prisma migration added (if the schema changed)
- [ ] ADR added (if an architectural decision changed)
