import type { RunStatus } from '@acs/contracts';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'accent';

const TONES: Record<Tone, string> = {
  neutral: 'bg-surface-3 text-ink-90',
  info: 'bg-info-soft text-info',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  accent: 'bg-accent-soft text-accent',
};

/** Soft tinted pill, as in the Figma tables. */
export function Badge({
  tone = 'neutral',
  dot = false,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

const RUN_STATUS: Record<RunStatus, { tone: Tone; label: string }> = {
  queued: { tone: 'neutral', label: 'Queued' },
  researching: { tone: 'accent', label: 'Researching' },
  writing: { tone: 'info', label: 'Writing' },
  reviewing: { tone: 'info', label: 'Reviewing' },
  done: { tone: 'success', label: 'Ready' },
  failed: { tone: 'danger', label: 'Failed' },
};

export function RunStatusBadge({ status }: { status: RunStatus | null }) {
  if (!status) return <Badge>Draft</Badge>;
  const { tone, label } = RUN_STATUS[status];
  return (
    <Badge tone={tone} dot>
      {label}
    </Badge>
  );
}

export function ScoreBadge({ score }: { score: number }) {
  const tone: Tone = score >= 80 ? 'success' : score >= 60 ? 'warning' : 'danger';
  return <Badge tone={tone}>Score {score}</Badge>;
}
