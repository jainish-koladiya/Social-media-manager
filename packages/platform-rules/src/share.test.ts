import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { composerLink } from './share';

describe('composerLink', () => {
  it('pre-fills X and Threads with encoded text', () => {
    const x = composerLink('x', { text: 'Hello & welcome #AI' });
    assert.equal(x?.url, 'https://x.com/intent/post?text=Hello%20%26%20welcome%20%23AI');
    assert.equal(x?.prefilled, true);
    assert.match(
      composerLink('threads', { text: 'hi' })?.url ?? '',
      /^https:\/\/www\.threads\.com\/intent\/post\?text=hi$/u,
    );
  });

  it('targets the subreddit when valid and includes the title', () => {
    const link = composerLink('reddit', {
      text: 'Body',
      title: 'A question',
      subreddit: 'startups',
    });
    assert.equal(
      link?.url,
      'https://www.reddit.com/r/startups/submit?type=TEXT&title=A%20question&text=Body',
    );
  });

  it('ignores an invalid subreddit instead of building a broken URL', () => {
    const link = composerLink('reddit', { text: 'Body', subreddit: '../etc' });
    assert.equal(link?.url, 'https://www.reddit.com/submit?type=TEXT&text=Body');
  });

  it('does not pre-fill Facebook and has no web composer for Instagram', () => {
    assert.deepEqual(composerLink('facebook', { text: 'x' }), {
      url: 'https://www.facebook.com/',
      prefilled: false,
    });
    assert.equal(composerLink('instagram', { text: 'x' }), null);
  });

  it('caps very long text', () => {
    const link = composerLink('linkedin', { text: 'a'.repeat(10_000) });
    assert.ok((link?.url.length ?? 0) < 3200);
  });
});
