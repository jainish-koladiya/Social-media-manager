import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadConfig } from './env';

const base = {
  WEB_ORIGIN: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://acs:acs@localhost:5432/acs',
  REDIS_URL: 'redis://localhost:6379',
};

describe('loadConfig', () => {
  it('applies defaults', () => {
    const config = loadConfig({ ...base });
    assert.equal(config.PORT, 4000);
    assert.equal(config.COOKIE_SECURE, true);
    assert.equal(config.WORKER_IN_PROCESS, false);
    assert.equal(config.GEMINI_API_KEY, null);
    assert.equal(config.GEMINI_THINKING_LEVEL, null);
  });

  it('parses booleans and numbers', () => {
    const config = loadConfig({
      ...base,
      COOKIE_SECURE: 'false',
      PORT: '5000',
      TAVILY_API_KEY: ' ',
    });
    assert.equal(config.COOKIE_SECURE, false);
    assert.equal(config.PORT, 5000);
    assert.equal(config.TAVILY_API_KEY, null);
  });

  it('lists every problem at once', () => {
    assert.throws(
      () => loadConfig({ WEB_ORIGIN: 'not-a-url' }),
      (error: Error) =>
        error.message.includes('WEB_ORIGIN') &&
        error.message.includes('DATABASE_URL') &&
        error.message.includes('REDIS_URL'),
    );
  });

  it('enforces production safety rules', () => {
    assert.throws(
      () => loadConfig({ ...base, NODE_ENV: 'production', COOKIE_SECURE: 'false' }),
      (error: Error) =>
        error.message.includes('GEMINI_API_KEY') && error.message.includes('COOKIE_SECURE'),
    );
  });
});
