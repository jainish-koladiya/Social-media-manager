import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  X_LINK_LENGTH,
  countChars,
  extractHashtags,
  extractLinks,
  firstLine,
  truncateForFeed,
} from './text';

describe('countChars', () => {
  it('counts code points, not UTF-16 units', () => {
    assert.equal(countChars('héllo 👋', 'codepoints'), 7);
  });

  it('counts every X link as 23 characters', () => {
    const text = 'Read https://example.com/a/very/long/path/that/goes/on?x=1';
    assert.equal(countChars(text, 'x-weighted'), 'Read '.length + X_LINK_LENGTH);
  });

  it('weights emoji and CJK as 2 on X', () => {
    assert.equal(countChars('ab👋', 'x-weighted'), 4);
    assert.equal(countChars('日本', 'x-weighted'), 4);
  });
});

describe('extractHashtags / extractLinks', () => {
  it('finds unicode hashtags but not anchors inside words', () => {
    assert.deepEqual(extractHashtags('Hello #AI and #नमस्ते but not a#b'), ['AI', 'नमस्ते']);
  });

  it('finds http and https links', () => {
    assert.deepEqual(extractLinks('see https://a.io and http://b.io/x.'), [
      'https://a.io',
      'http://b.io/x.',
    ]);
  });
});

describe('truncateForFeed', () => {
  it('leaves short text alone', () => {
    assert.deepEqual(truncateForFeed('short', 10), { visible: 'short', isTruncated: false });
  });

  it('breaks at the last word boundary before the limit', () => {
    const result = truncateForFeed('one two three four five six', 15);
    assert.equal(result.isTruncated, true);
    assert.equal(result.visible, 'one two three');
  });
});

describe('firstLine', () => {
  it('stops at the first sentence end', () => {
    assert.equal(firstLine('AI agents are here. They change things.'), 'AI agents are here.');
  });

  it('stops at the first line break', () => {
    assert.equal(firstLine('Hook without period\nSecond line.'), 'Hook without period');
  });
});
