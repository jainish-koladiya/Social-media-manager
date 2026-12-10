import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PLATFORMS } from './platforms';
import { PLATFORM_RULES } from './rules';
import { validatePost } from './validate';

const codes = (result: ReturnType<typeof validatePost>) => result.issues.map((i) => i.code);

describe('validatePost', () => {
  it('has rules for every platform', () => {
    for (const platform of PLATFORMS) {
      assert.equal(PLATFORM_RULES[platform].id, platform);
    }
  });

  it('accepts a clean LinkedIn post', () => {
    const result = validatePost('linkedin', {
      text: 'AI agents now close support tickets on their own.\n\nHere is what we learned. #AI',
    });
    assert.equal(result.ok, true);
    assert.deepEqual(codes(result), []);
  });

  it('rejects an X post over 280 weighted characters', () => {
    const result = validatePost('x', { text: 'a'.repeat(281) });
    assert.equal(result.ok, false);
    assert.ok(codes(result).includes('TEXT_TOO_LONG'));
  });

  it('requires a Reddit title and flags hashtags', () => {
    const result = validatePost('reddit', { text: 'Body text #growth', title: '' });
    assert.equal(result.ok, false);
    assert.ok(codes(result).includes('TITLE_REQUIRED'));
    assert.ok(codes(result).includes('HASHTAGS_NOT_USED'));
  });

  it('rejects a Reddit title over 300 characters', () => {
    const result = validatePost('reddit', { text: 'Body', title: 't'.repeat(301) });
    assert.ok(codes(result).includes('TITLE_TOO_LONG'));
  });

  it('allows only one topic tag on Threads', () => {
    const result = validatePost('threads', { text: 'Hot take #ai #startups' });
    assert.equal(result.ok, false);
    assert.ok(codes(result).includes('TOO_MANY_HASHTAGS'));
  });

  it('caps Threads at 5 links', () => {
    const links = Array.from({ length: 6 }, (_, i) => `https://x${i}.io`).join(' ');
    const result = validatePost('threads', { text: links });
    assert.ok(codes(result).includes('TOO_MANY_LINKS'));
  });

  it('warns that Instagram links are not clickable and an image is needed', () => {
    const result = validatePost('instagram', {
      text: 'New guide out now https://example.com #a #b #c',
      hasImage: false,
    });
    assert.equal(result.ok, true);
    assert.ok(codes(result).includes('LINK_NOT_CLICKABLE'));
    assert.ok(codes(result).includes('IMAGE_REQUIRED'));
  });

  it('warns when the hook is longer than the visible preview', () => {
    const result = validatePost('linkedin', { text: `${'word '.repeat(60)}end.` });
    assert.ok(codes(result).includes('HOOK_CUT_OFF'));
  });

  it('flags empty text', () => {
    const result = validatePost('facebook', { text: '   ' });
    assert.equal(result.ok, false);
    assert.ok(codes(result).includes('TEXT_EMPTY'));
  });
});
