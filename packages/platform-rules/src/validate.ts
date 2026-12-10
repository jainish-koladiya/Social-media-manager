import type { Platform } from './platforms';
import { getRules } from './rules';
import { countChars, extractHashtags, extractLinks, firstLine } from './text';

export type IssueSeverity = 'error' | 'warning' | 'info';

export type IssueCode =
  | 'TEXT_EMPTY'
  | 'TEXT_TOO_LONG'
  | 'TITLE_REQUIRED'
  | 'TITLE_TOO_LONG'
  | 'HOOK_CUT_OFF'
  | 'TOO_MANY_HASHTAGS'
  | 'HASHTAGS_OUTSIDE_RECOMMENDED'
  | 'HASHTAGS_NOT_USED'
  | 'TOO_MANY_LINKS'
  | 'LINK_NOT_CLICKABLE'
  | 'IMAGE_REQUIRED';

export interface Issue {
  code: IssueCode;
  severity: IssueSeverity;
  message: string;
}

export interface PostForValidation {
  text: string;
  title?: string | null;
  hasImage?: boolean;
}

export interface ValidationResult {
  ok: boolean;
  charCount: number;
  maxChars: number;
  issues: Issue[];
}

/**
 * Deterministic checks that run before (and independently of) the AI review.
 * `ok` is false only when the post would be rejected or cut by the platform.
 */
export function validatePost(platform: Platform, post: PostForValidation): ValidationResult {
  const rules = getRules(platform);
  const issues: Issue[] = [];
  const text = post.text ?? '';
  const charCount = countChars(text, rules.counting);

  if (text.trim().length === 0) {
    issues.push({ code: 'TEXT_EMPTY', severity: 'error', message: 'The post has no text.' });
  }

  if (charCount > rules.maxChars) {
    issues.push({
      code: 'TEXT_TOO_LONG',
      severity: 'error',
      message: `${rules.label} allows ${rules.maxChars} characters; this post has ${charCount}.`,
    });
  }

  if (rules.title) {
    const title = post.title?.trim() ?? '';
    if (rules.title.required && title.length === 0) {
      issues.push({
        code: 'TITLE_REQUIRED',
        severity: 'error',
        message: `${rules.label} posts need a title.`,
      });
    } else if (Array.from(title).length > rules.title.maxChars) {
      issues.push({
        code: 'TITLE_TOO_LONG',
        severity: 'error',
        message: `${rules.label} titles are limited to ${rules.title.maxChars} characters.`,
      });
    }
  }

  if (rules.visibleChars < rules.maxChars && text.length > 0) {
    const hookLength = countChars(firstLine(text), rules.counting);
    if (hookLength > rules.visibleChars) {
      issues.push({
        code: 'HOOK_CUT_OFF',
        severity: 'warning',
        message: `The opening line is cut by "see more" after about ${rules.visibleChars} characters. Shorten the hook.`,
      });
    }
  }

  const hashtags = extractHashtags(text);
  if (rules.hashtags.hardMax === 0 && hashtags.length > 0) {
    issues.push({
      code: 'HASHTAGS_NOT_USED',
      severity: 'warning',
      message: `Hashtags are not used on ${rules.label} and can read as spam. Remove them.`,
    });
  } else if (hashtags.length > rules.hashtags.hardMax) {
    issues.push({
      code: 'TOO_MANY_HASHTAGS',
      severity: 'error',
      message: `${rules.label} allows at most ${rules.hashtags.hardMax} hashtag${rules.hashtags.hardMax === 1 ? '' : 's'}; found ${hashtags.length}.`,
    });
  } else {
    const [min, max] = rules.hashtags.recommended;
    if (hashtags.length < min || hashtags.length > max) {
      issues.push({
        code: 'HASHTAGS_OUTSIDE_RECOMMENDED',
        severity: 'info',
        message: `${min === max ? min : `${min}–${max}`} hashtags usually work best on ${rules.label}; found ${hashtags.length}.`,
      });
    }
  }

  const links = extractLinks(text);
  if (links.length > 0 && !rules.links.clickable) {
    issues.push({
      code: 'LINK_NOT_CLICKABLE',
      severity: 'warning',
      message: `Links in ${rules.label} captions are not clickable. Use "link in bio" instead.`,
    });
  }
  if (rules.links.max !== null && links.length > rules.links.max) {
    issues.push({
      code: 'TOO_MANY_LINKS',
      severity: 'error',
      message: `${rules.label} allows at most ${rules.links.max} links; found ${links.length}.`,
    });
  }

  if (rules.image.required && post.hasImage === false) {
    issues.push({
      code: 'IMAGE_REQUIRED',
      severity: 'warning',
      message: `${rules.label} posts need an image or video. Add a poster before publishing.`,
    });
  }

  return {
    ok: !issues.some((issue) => issue.severity === 'error'),
    charCount,
    maxChars: rules.maxChars,
    issues,
  };
}
