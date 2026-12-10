'use client';

import type { PostBody } from '@acs/contracts';
import { type AspectRatio, type Platform, getRules, truncateForFeed } from '@acs/platform-rules';
import {
  ArrowBigDown,
  ArrowBigUp,
  Bookmark,
  Heart,
  ImageIcon,
  MessageCircle,
  Repeat2,
  Send,
  Share,
  ThumbsUp,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';

const RATIO_CSS: Record<AspectRatio, string> = {
  '1:1': '1 / 1',
  '4:5': '4 / 5',
  '1.91:1': '1.91 / 1',
  '16:9': '16 / 9',
  '4:3': '4 / 3',
  '9:16': '9 / 16',
};

function Avatar({ name, round = true }: { name: string; round?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center bg-ink text-xs font-semibold text-surface',
        round ? 'rounded-full' : 'rounded-sm',
      )}
    >
      {initials(name)}
    </span>
  );
}

function ImageSlot({ platform, note }: { platform: Platform; note: string | null }) {
  const ratio = getRules(platform).image.preferred;
  return (
    <div
      className="flex w-full flex-col items-center justify-center gap-2 bg-surface-3 px-6 text-center text-xs text-ink-2"
      style={{ aspectRatio: RATIO_CSS[ratio] }}
    >
      <ImageIcon aria-hidden className="size-6 text-ink-3" />
      <span>Poster · {ratio}</span>
      {note ? <span className="line-clamp-2 max-w-xs text-ink-3">{note}</span> : null}
    </div>
  );
}

/** Text as the feed shows it, cut at the platform's "see more" point. */
function FeedText({
  platform,
  text,
  moreLabel,
}: {
  platform: Platform;
  text: string;
  moreLabel: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const { visible, isTruncated } = truncateForFeed(text, getRules(platform).visibleChars);
  const shown = expanded || !isTruncated ? text : visible;
  return (
    <p className="text-sm leading-relaxed break-words whitespace-pre-line text-ink">
      {shown}
      {isTruncated && !expanded ? (
        <>
          {'… '}
          <button
            type="button"
            className="font-medium text-ink-2 hover:underline"
            onClick={() => setExpanded(true)}
          >
            {moreLabel}
          </button>
        </>
      ) : null}
    </p>
  );
}

function Actions({ items }: { items: Array<{ icon: typeof Heart; label: string }> }) {
  return (
    <div className="flex items-center justify-between border-t border-line px-3 py-1 text-ink-2">
      {items.map(({ icon: Icon, label }) => (
        <span key={label} className="flex items-center gap-1.5 px-2 py-2 text-xs">
          <Icon aria-hidden className="size-4" />
          {label}
        </span>
      ))}
    </div>
  );
}

interface PreviewProps {
  platform: Platform;
  body: PostBody;
  author: string;
}

/**
 * Approximate feed rendering for each platform: author line, text cut at
 * "see more", image slot in the platform's preferred ratio, action row.
 * It is a guide, not a pixel copy of the apps.
 */
export function PreviewCard({ platform, body, author }: PreviewProps): ReactNode {
  const handle = `@${
    author
      .toLowerCase()
      .replace(/[^a-z0-9]+/gu, '')
      .slice(0, 15) || 'brand'
  }`;
  const frame =
    'mx-auto w-full max-w-[440px] overflow-hidden rounded-sm border border-line bg-surface';

  switch (platform) {
    case 'linkedin':
    case 'facebook':
      return (
        <article className={frame} aria-label={`${getRules(platform).label} preview`}>
          <header className="flex items-center gap-3 p-4">
            <Avatar name={author} round={platform === 'facebook'} />
            <div>
              <p className="text-sm font-semibold">{author}</p>
              <p className="text-xs text-ink-2">
                {platform === 'linkedin' ? 'Company · Just now' : 'Just now'}
              </p>
            </div>
          </header>
          <div className="px-4 pb-3">
            <FeedText
              platform={platform}
              text={body.text}
              moreLabel={platform === 'linkedin' ? 'see more' : 'See more'}
            />
          </div>
          <ImageSlot platform={platform} note={body.imagePrompt} />
          <Actions
            items={
              platform === 'linkedin'
                ? [
                    { icon: ThumbsUp, label: 'Like' },
                    { icon: MessageCircle, label: 'Comment' },
                    { icon: Repeat2, label: 'Repost' },
                    { icon: Send, label: 'Send' },
                  ]
                : [
                    { icon: ThumbsUp, label: 'Like' },
                    { icon: MessageCircle, label: 'Comment' },
                    { icon: Share, label: 'Share' },
                  ]
            }
          />
        </article>
      );

    case 'instagram':
      return (
        <article className={frame} aria-label="Instagram preview">
          <header className="flex items-center gap-3 px-3 py-2.5">
            <Avatar name={author} />
            <p className="text-sm font-semibold">{handle.slice(1)}</p>
          </header>
          <ImageSlot platform={platform} note={body.imagePrompt} />
          <div className="flex items-center gap-4 px-3 pt-3 text-ink">
            <Heart aria-hidden className="size-5" />
            <MessageCircle aria-hidden className="size-5" />
            <Send aria-hidden className="size-5" />
            <Bookmark aria-hidden className="ml-auto size-5" />
          </div>
          <div className="px-3 pt-2 pb-4">
            <FeedText
              platform={platform}
              text={`${handle.slice(1)} ${body.text}`}
              moreLabel="more"
            />
          </div>
        </article>
      );

    case 'x':
    case 'threads':
      return (
        <article className={cn(frame, 'p-4')} aria-label={`${getRules(platform).label} preview`}>
          <div className="flex gap-3">
            <Avatar name={author} />
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className="font-semibold">{author}</span>{' '}
                <span className="text-ink-2">{handle} · now</span>
              </p>
              <div className="mt-1">
                <FeedText platform={platform} text={body.text} moreLabel="Show more" />
              </div>
              <div className="mt-3 overflow-hidden rounded-sm border border-line">
                <ImageSlot platform={platform} note={body.imagePrompt} />
              </div>
              <div className="mt-3 flex items-center justify-between pr-6 text-ink-2">
                <MessageCircle aria-hidden className="size-4" />
                <Repeat2 aria-hidden className="size-4" />
                <Heart aria-hidden className="size-4" />
                <Share aria-hidden className="size-4" />
              </div>
            </div>
          </div>
        </article>
      );

    case 'reddit':
      return (
        <article className={cn(frame, 'flex')} aria-label="Reddit preview">
          <div className="flex w-10 flex-col items-center gap-1 bg-surface-2 py-3 text-ink-2">
            <ArrowBigUp aria-hidden className="size-5" />
            <span className="text-xs font-semibold">1</span>
            <ArrowBigDown aria-hidden className="size-5" />
          </div>
          <div className="min-w-0 flex-1 p-3">
            <p className="text-xs text-ink-2">
              <span className="font-semibold text-ink">
                r/{body.subreddit ?? 'choose-a-subreddit'}
              </span>{' '}
              · Posted by u/{handle.slice(1)} just now
            </p>
            <h3 className="mt-1 text-base font-semibold">{body.title || 'Add a title'}</h3>
            <div className="mt-2">
              <FeedText platform={platform} text={body.text} moreLabel="Read more" />
            </div>
            <div className="mt-3 flex items-center gap-4 text-xs text-ink-2">
              <span className="flex items-center gap-1.5">
                <MessageCircle aria-hidden className="size-4" /> Comment
              </span>
              <span className="flex items-center gap-1.5">
                <Share aria-hidden className="size-4" /> Share
              </span>
            </div>
          </div>
        </article>
      );
  }
}
