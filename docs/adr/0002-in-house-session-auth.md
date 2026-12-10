# 0002. In-house session auth instead of Better Auth

- Status: accepted
- Date: 2026-12-10

## Context

The plan proposed Better Auth. It is ESM-first, and the NestJS API compiles
to CommonJS. Mixing them needs dynamic imports or an ESM migration of the
whole API. V1 needs email and password, email verification and
workspace-scoped roles, nothing more.

## Decision

Implement auth in the `identity` module:

- **Passwords:** Node's built-in scrypt (N=2^15, r=8, p=1). Parameters are
  stored per hash, and a hash is upgraded on the next sign-in.
- **Sessions:** opaque 256-bit tokens. Only their SHA-256 hash is stored.
  The cookie is HttpOnly and SameSite=Lax, with sliding 30-day expiry.
- **Unknown emails:** sign-in takes the same time as for known ones, by
  verifying against a dummy hash.
- **CSRF:** an `OriginGuard` rejects state-changing requests that carry the
  session cookie but come from another origin.
- **Email verification:** single-use, 24-hour tokens.
- **Roles:** workspace roles are enforced by `WorkspaceGuard` and `@MinRole()`.

## Consequences

- No third-party auth dependency or per-user fee.
- OAuth sign-in (Google, LinkedIn) has to be added by hand. Revisit Better
  Auth or a hosted provider when that is needed.
