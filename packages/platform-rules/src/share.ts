import type { Platform } from './platforms';

export interface ComposerLink {
  url: string;
  /** True when the platform pre-fills the text from the URL; otherwise the user pastes it. */
  prefilled: boolean;
}

export interface ShareablePost {
  text: string;
  title?: string | null;
  subreddit?: string | null;
}

const SUBREDDIT = /^[A-Za-z0-9_]{2,21}$/u;
/** Keep URLs well under browser and server limits (~8 KB). */
const MAX_TEXT_IN_URL = 3000;

function encode(text: string): string {
  return encodeURIComponent(text.slice(0, MAX_TEXT_IN_URL));
}

/**
 * Links that open each platform's composer for manual publishing (V1).
 * X, Threads and Reddit document text pre-fill; LinkedIn's `shareActive`
 * parameter is unofficial and may change; Facebook ignores pre-filled text
 * by policy. Instagram has no web composer: return null and use the
 * device share sheet instead.
 */
export function composerLink(platform: Platform, post: ShareablePost): ComposerLink | null {
  switch (platform) {
    case 'x':
      return { url: `https://x.com/intent/post?text=${encode(post.text)}`, prefilled: true };
    case 'threads':
      return {
        url: `https://www.threads.com/intent/post?text=${encode(post.text)}`,
        prefilled: true,
      };
    case 'reddit': {
      const subreddit = post.subreddit && SUBREDDIT.test(post.subreddit) ? post.subreddit : null;
      const base = subreddit
        ? `https://www.reddit.com/r/${subreddit}/submit`
        : 'https://www.reddit.com/submit';
      const title = post.title ? `&title=${encodeURIComponent(post.title.slice(0, 300))}` : '';
      return { url: `${base}?type=TEXT${title}&text=${encode(post.text)}`, prefilled: true };
    }
    case 'linkedin':
      return {
        url: `https://www.linkedin.com/feed/?shareActive=true&text=${encode(post.text)}`,
        prefilled: true,
      };
    case 'facebook':
      return { url: 'https://www.facebook.com/', prefilled: false };
    case 'instagram':
      return null;
  }
}
