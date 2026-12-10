# 0005. Manual publishing in V1, unified API in V2

- Status: accepted
- Date: 2026-12-10

## Context

Direct posting needs app review on most platforms:

- **Meta** (Instagram, Facebook, Threads): app review and business
  verification.
- **LinkedIn:** the Community Management API for company pages.
- **X:** pay-per-use pricing.
- **Reddit:** closed self-serve API access in November 2025. Business use
  needs a contract.

## Decision

- V1 publishes manually. `composerLink()` in `@acs/platform-rules` opens
  each platform's composer:
  - X, Threads and Reddit pre-fill the text.
  - LinkedIn uses an unofficial pre-fill parameter.
  - Facebook needs the text pasted.
  - Instagram has no web composer, so the app copies the text and uses
    the device share sheet.
- Start the Meta, LinkedIn and X approvals in month one.
- V2 adds direct publishing and scheduling through a unified posting API
  (Ayrshare or Zernio) behind a `PublishingPort`.
- Reddit stays manual unless there is a commercial agreement.

## Consequences

- V1 ships without waiting on approvals.
- Composer URLs can change without notice. They live in one tested function.
