'use client';

import type { GeneratedPost, PostBody } from '@acs/contracts';
import { composerLink, countChars, getRules, validatePost } from '@acs/platform-rules';
import { Check, Copy, ExternalLink, RotateCcw, Save } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Badge, ScoreBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Alert } from '@/components/ui/feedback';
import { Field, Input, Textarea } from '@/components/ui/field';
import { cn } from '@/lib/cn';
import { useSavePostVersion } from '@/lib/queries';

import { PreviewCard } from './preview-card';

function sameBody(a: PostBody, b: PostBody): boolean {
  return a.text === b.text && a.title === b.title && a.subreddit === b.subreddit;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function PostEditor({
  post,
  author,
  workspaceId,
  ideaId,
  canEdit,
}: {
  post: GeneratedPost;
  author: string;
  workspaceId: string;
  ideaId: string;
  canEdit: boolean;
}) {
  const rules = getRules(post.platform);
  const saved = post.current.body;
  const [draft, setDraft] = useState<PostBody>(saved);
  const [notice, setNotice] = useState<string | null>(null);
  const save = useSavePostVersion(workspaceId, ideaId);

  // A new version (saved or regenerated) becomes the baseline. Keyed on the
  // version id only, so a background refetch never wipes unsaved edits.
  const versionId = post.current.id;
  useEffect(() => {
    setDraft(post.current.body);
  }, [versionId]);

  const dirty = !sameBody(draft, saved);
  const check = useMemo(
    () => validatePost(post.platform, { text: draft.text, title: draft.title }),
    [draft.text, draft.title, post.platform],
  );
  const charCount = countChars(draft.text, rules.counting);
  const review = post.current.review;

  async function onCopy() {
    setNotice(
      (await copyText(draft.text))
        ? 'Copied to clipboard.'
        : 'Copy failed. Select the text and copy it.',
    );
  }

  async function onOpen() {
    const link = composerLink(post.platform, draft);
    if (!link) {
      // Instagram: no web composer. Use the device share sheet on mobile, else copy.
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({ text: draft.text });
          return;
        } catch {
          // Cancelled or unsupported; fall back to copying.
        }
      }
      setNotice(
        (await copyText(draft.text))
          ? 'Caption copied. Open Instagram, add your poster and paste.'
          : 'Copy the caption and paste it in Instagram.',
      );
      return;
    }
    if (!link.prefilled) {
      await copyText(draft.text);
      setNotice(`Text copied. Paste it into ${rules.label}.`);
    }
    window.open(link.url, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
      <div className="flex flex-col gap-4">
        {post.platform === 'reddit' ? (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_180px]">
            <Field label="Title">
              {({ id }) => (
                <Input
                  id={id}
                  maxLength={300}
                  disabled={!canEdit}
                  value={draft.title ?? ''}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                />
              )}
            </Field>
            <Field label="Subreddit">
              {({ id }) => (
                <Input
                  id={id}
                  maxLength={21}
                  disabled={!canEdit}
                  placeholder="startups"
                  value={draft.subreddit ?? ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      subreddit: event.target.value.replace(/^r\//iu, '').trim() || null,
                    })
                  }
                />
              )}
            </Field>
          </div>
        ) : null}

        <Field
          label="Post text"
          hint={
            <span className={cn(charCount > rules.maxChars && 'font-medium text-danger')}>
              {charCount.toLocaleString()} / {rules.maxChars.toLocaleString()} characters
            </span>
          }
        >
          {({ id, describedBy }) => (
            <Textarea
              id={id}
              rows={12}
              disabled={!canEdit}
              value={draft.text}
              onChange={(event) => setDraft({ ...draft, text: event.target.value })}
              aria-describedby={describedBy}
            />
          )}
        </Field>

        {check.issues.length > 0 ? (
          <ul className="flex flex-col gap-2" aria-label="Rule checks">
            {check.issues.map((issue) => (
              <li key={issue.code} className="flex items-start gap-2 text-sm">
                <Badge
                  tone={
                    issue.severity === 'error'
                      ? 'danger'
                      : issue.severity === 'warning'
                        ? 'warning'
                        : 'neutral'
                  }
                >
                  {issue.severity}
                </Badge>
                <span className="text-ink-90">{issue.message}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm text-success">
            <Check aria-hidden className="size-4" /> Passes {rules.label} checks.
          </p>
        )}

        {review && review.suggestions.length > 0 && !dirty ? (
          <div className="rounded-sm bg-surface-2 p-4">
            <p className="text-sm font-medium">Suggestions</p>
            <ul className="mt-2 list-disc pl-5 text-sm text-ink-90">
              {review.suggestions.map((suggestion) => (
                <li key={suggestion}>{suggestion}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {save.error ? <Alert tone="danger">{save.error.message}</Alert> : null}
        {notice ? <Alert tone="success">{notice}</Alert> : null}

        <div className="flex flex-wrap gap-2">
          {canEdit ? (
            <>
              <Button
                disabled={!dirty || !check.ok}
                loading={save.isPending}
                onClick={() => save.mutate({ postId: post.id, body: draft })}
              >
                <Save aria-hidden className="size-4" /> Save version
              </Button>
              <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(saved)}>
                <RotateCcw aria-hidden className="size-4" /> Reset
              </Button>
            </>
          ) : null}
          <Button variant="outline" onClick={() => void onCopy()}>
            <Copy aria-hidden className="size-4" /> Copy text
          </Button>
          <Button variant="outline" onClick={() => void onOpen()}>
            <ExternalLink aria-hidden className="size-4" />
            {post.platform === 'instagram' ? 'Share' : `Open ${rules.label}`}
          </Button>
        </div>
        <p className="text-xs text-ink-2">
          Version {post.current.versionNo} ·{' '}
          {post.current.author === 'ai' ? 'written by AI' : 'edited by you'}
        </p>
      </div>

      <div className="xl:sticky xl:top-20 xl:self-start">
        <p className="mb-2 text-xs font-medium tracking-wide text-ink-2 uppercase">
          {rules.label} preview
        </p>
        <PreviewCard platform={post.platform} body={draft} author={author} />
      </div>
    </div>
  );
}

/** Tabbed editor + preview for every generated post of an idea. */
export function PostWorkbench({
  posts,
  author,
  workspaceId,
  ideaId,
  canEdit,
}: {
  posts: GeneratedPost[];
  author: string;
  workspaceId: string;
  ideaId: string;
  canEdit: boolean;
}) {
  const [activeId, setActiveId] = useState(posts[0]?.id ?? null);
  const active = posts.find((post) => post.id === activeId) ?? posts[0];
  if (!active) return null;

  return (
    <Card>
      <div
        role="tablist"
        aria-label="Platforms"
        className="flex gap-1 overflow-x-auto border-b border-line px-3"
      >
        {posts.map((post) => {
          const selected = post.id === active.id;
          return (
            <button
              key={post.id}
              role="tab"
              type="button"
              id={`tab-${post.id}`}
              aria-selected={selected}
              aria-controls={`panel-${post.id}`}
              onClick={() => setActiveId(post.id)}
              className={cn(
                '-mb-px flex items-center gap-2 border-b-2 px-3 py-3 text-sm whitespace-nowrap transition-colors',
                selected
                  ? 'border-ink font-medium text-ink'
                  : 'border-transparent text-ink-2 hover:text-ink',
              )}
            >
              {getRules(post.platform).label}
              {post.current.review ? <ScoreBadge score={post.current.review.score} /> : null}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`panel-${active.id}`}
        aria-labelledby={`tab-${active.id}`}
        className="p-5"
      >
        <PostEditor
          key={active.id}
          post={active}
          author={author}
          workspaceId={workspaceId}
          ideaId={ideaId}
          canEdit={canEdit}
        />
      </div>
    </Card>
  );
}
