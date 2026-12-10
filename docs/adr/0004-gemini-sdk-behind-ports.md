# 0004. Official Gemini SDK behind ports, not Vercel AI SDK

- Status: accepted
- Date: 2026-12-10

## Context

V1 uses one model vendor (Gemini) for writing, review and Google Search
grounding, with Tavily as the fallback search. Vercel AI SDK 7 is ESM-only
and requires Node 22+, which conflicts with the CommonJS NestJS build.

## Decision

- Business code depends on `LlmPort` and `SearchPort` (`platform/ai`).
- `integrations/gemini` implements both with the official `@google/genai`
  SDK:
  - JSON-schema output is validated with Zod, with one repair retry.
  - Usage and cost are computed per call; thinking tokens count as output.
- Grounding is used first while under `GROUNDING_DAILY_LIMIT`, because
  Google caps it at 1,500 requests a day. Tavily takes the overflow.
- Model ids and prices are configuration, not code.

## Consequences

- Adding OpenAI or Anthropic means one new adapter folder.
- The SDK response is read through a minimal local type, so SDK typing
  changes do not ripple through the code.
