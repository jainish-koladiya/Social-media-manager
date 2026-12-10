import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getDummyHash, hashPassword, needsRehash, verifyPassword } from './password';
import { isExpired, refreshDecision, sessionExpiry } from './session-policy';
import { generateToken, hashToken, isWellFormedToken } from './tokens';

describe('password hashing', () => {
  it('verifies the right password and rejects others', async () => {
    const hash = await hashPassword('correct horse battery');
    assert.match(hash, /^scrypt\$15\$8\$1\$/u);
    assert.equal(await verifyPassword('correct horse battery', hash), true);
    assert.equal(await verifyPassword('correct horse batterY', hash), false);
  });

  it('salts every hash', async () => {
    assert.notEqual(await hashPassword('same'), await hashPassword('same'));
  });

  it('normalizes unicode so visually equal passwords match', async () => {
    const hash = await hashPassword('café-password');
    assert.equal(await verifyPassword('café-password', hash), true);
  });

  it('rejects malformed stored hashes without throwing', async () => {
    assert.equal(await verifyPassword('x', 'not-a-hash'), false);
    assert.equal(await verifyPassword('x', 'scrypt$99$8$1$AAAA$BBBB'), false);
  });

  it('flags hashes with old parameters for upgrade', async () => {
    assert.equal(needsRehash(await hashPassword('p')), false);
    assert.equal(needsRehash('scrypt$14$8$1$AAAA$BBBB'), true);
  });

  it('provides a stable dummy hash for timing equalization', async () => {
    assert.equal(await getDummyHash(), await getDummyHash());
  });
});

describe('tokens', () => {
  it('are 256-bit base64url and hash to 64 hex chars', () => {
    const token = generateToken();
    assert.equal(isWellFormedToken(token), true);
    assert.match(hashToken(token), /^[0-9a-f]{64}$/u);
    assert.equal(isWellFormedToken('short'), false);
    assert.equal(isWellFormedToken(undefined), false);
  });
});

describe('session policy', () => {
  const now = new Date('2026-12-10T12:00:00Z');

  it('detects expiry', () => {
    assert.equal(isExpired({ expiresAt: now, lastSeenAt: now }, now), true);
    assert.equal(isExpired({ expiresAt: sessionExpiry(now, 1), lastSeenAt: now }, now), false);
  });

  it('extends only when less than half the lifetime is left', () => {
    const fresh = refreshDecision({ expiresAt: sessionExpiry(now, 30), lastSeenAt: now }, now, 30);
    assert.deepEqual(fresh, { extendTo: null, touch: false });

    const aging = refreshDecision({ expiresAt: sessionExpiry(now, 10), lastSeenAt: now }, now, 30);
    assert.equal(aging.extendTo?.toISOString(), sessionExpiry(now, 30).toISOString());
    assert.equal(aging.touch, true);
  });

  it('throttles last-seen writes to every 5 minutes', () => {
    const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);
    const decision = refreshDecision(
      { expiresAt: sessionExpiry(now, 30), lastSeenAt: tenMinutesAgo },
      now,
      30,
    );
    assert.deepEqual(decision, { extendTo: null, touch: true });
  });
});
