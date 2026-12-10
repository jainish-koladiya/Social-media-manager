# Runbook: AI provider outage or quota exhausted

## Symptoms

- Run failure rate rises. Failed runs carry the code `AI_UNAVAILABLE`.
- Worker logs show `Run step failed; will retry` with Gemini 429 or 5xx
  errors.
- Research logs show `Research provider failed` for `gemini-grounding`.

## What already happens automatically

- Jobs retry three times with exponential backoff (5 s, 10 s, 20 s).
- When grounding fails or the daily limit is reached, research falls back to
  Tavily, then continues without facts.
- Every run that fails releases its credits. The user sees "Your credits
  were refunded".
- The sweeper stops runs stuck for more than 15 minutes.

## Actions

1. Check Google AI Studio: the status page, the project's quota and the spend
   cap. A reached spend cap looks like an outage.
2. If the grounding daily cap is reached, lower `GROUNDING_DAILY_LIMIT` so
   Tavily takes over earlier, or wait for the reset at midnight UTC.
3. During a long outage, pause intake. Scale the worker to 0 so jobs wait in
   the queue rather than fail, and post a banner. Queued jobs run when
   workers return.
4. After recovery, check failed jobs in the dead-letter set and the
   `ai_usage_events` cost for the day.
