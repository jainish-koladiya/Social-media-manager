# 0003. Generation runs are queued jobs with SSE progress

- Status: accepted
- Date: 2026-12-10

## Context

A run (research, write, review) takes 15 to 45 seconds and calls paid,
rate-limited providers. Holding an HTTP request open that long is fragile,
and retries must not double-charge users.

## Decision

1. `POST /ideas` validates the request, reserves credits against an
   app-minted UUIDv7 run id, inserts the idea and run, and enqueues a BullMQ
   job with `jobId = runId`. It returns in under 300 ms.
2. The client sends an `Idempotency-Key`. Retries replay the first response.
3. The worker runs each step and publishes status to Redis pub/sub
   (`run:<id>`). The API relays it over SSE and sends the current state on
   connect. `GET /runs/:id` is the polling fallback.
4. Failures:
   - Provider outages retry with exponential backoff.
   - Invalid model output fails fast.
   - Every failure releases the reserved credits.
5. A sweeper stops runs that have not progressed for 15 minutes (60 minutes
   if their job is still queued) and refunds them.

## Consequences

- The API stays fast and stateless; worker capacity scales separately.
- A BullMQ limiter caps total run starts per minute to protect provider
  rate limits.
- Every step is idempotent per run. Research is stored per run, and posts
  already saved are not regenerated.
