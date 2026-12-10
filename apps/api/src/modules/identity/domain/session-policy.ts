const DAY_MS = 24 * 60 * 60 * 1000;
const LAST_SEEN_WRITE_INTERVAL_MS = 5 * 60 * 1000;

export interface SessionTimes {
  expiresAt: Date;
  lastSeenAt: Date;
}

export interface SessionRefresh {
  /** New expiry when the session is extended (sliding window), else null. */
  extendTo: Date | null;
  /** True when lastSeenAt is stale enough to be worth a write. */
  touch: boolean;
}

export function sessionExpiry(now: Date, ttlDays: number): Date {
  return new Date(now.getTime() + ttlDays * DAY_MS);
}

export function isExpired(session: SessionTimes, now: Date): boolean {
  return session.expiresAt.getTime() <= now.getTime();
}

/**
 * Sliding sessions: once less than half the lifetime is left, extend to a
 * full lifetime. Writes are throttled so a busy user does not cause a
 * database write on every request.
 */
export function refreshDecision(session: SessionTimes, now: Date, ttlDays: number): SessionRefresh {
  const remaining = session.expiresAt.getTime() - now.getTime();
  const extendTo = remaining < (ttlDays * DAY_MS) / 2 ? sessionExpiry(now, ttlDays) : null;
  const touch =
    extendTo !== null || now.getTime() - session.lastSeenAt.getTime() > LAST_SEEN_WRITE_INTERVAL_MS;
  return { extendTo, touch };
}
