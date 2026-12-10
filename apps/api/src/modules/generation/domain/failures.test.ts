import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AiProviderError } from '../../../platform/ai/ports';
import { describeFailure } from './failures';
import { WriterOutputError } from './writer-output';

describe('describeFailure', () => {
  it('retries rate limits and outages', () => {
    const failure = describeFailure(new AiProviderError('rate_limited', 'x', 'gemini'));
    assert.equal(failure.code, 'AI_UNAVAILABLE');
    assert.equal(failure.retryable, true);
  });

  it('does not retry invalid output or rejected requests', () => {
    assert.equal(
      describeFailure(new AiProviderError('invalid_output', 'x', 'gemini')).retryable,
      false,
    );
    assert.equal(
      describeFailure(new AiProviderError('bad_request', 'x', 'gemini')).code,
      'AI_REJECTED',
    );
    assert.equal(describeFailure(new WriterOutputError('missing')).retryable, false);
  });

  it('retries unknown errors (e.g. a database blip) and always mentions the refund', () => {
    const failure = describeFailure(new Error('connection reset'));
    assert.equal(failure.retryable, true);
    assert.match(failure.message, /refunded/u);
  });
});
