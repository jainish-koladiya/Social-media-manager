'use client';

import type { RunStatus } from '@acs/contracts';
import { Check, Circle } from 'lucide-react';

import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/cn';

interface Step {
  status: RunStatus;
  label: string;
}

const ORDER: RunStatus[] = ['queued', 'researching', 'writing', 'reviewing', 'done'];

/** Vertical step list that follows the run's live status. */
export function RunProgress({
  status,
  researchEnabled,
}: {
  status: RunStatus | null;
  researchEnabled: boolean;
}) {
  const steps: Step[] = [
    { status: 'queued', label: 'Queued' },
    ...(researchEnabled ? [{ status: 'researching' as const, label: 'Researching the web' }] : []),
    { status: 'writing', label: 'Writing a post for each platform' },
    { status: 'reviewing', label: 'Checking against platform rules' },
    { status: 'done', label: 'Ready' },
  ];
  const current = ORDER.indexOf(status ?? 'queued');

  return (
    <ol className="flex flex-col gap-3" aria-live="polite">
      {steps.map((step) => {
        const index = ORDER.indexOf(step.status);
        const state =
          status === 'done' || index < current
            ? 'complete'
            : index === current
              ? 'active'
              : 'pending';
        return (
          <li key={step.status} className="flex items-center gap-3 text-sm">
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full border',
                state === 'complete' && 'border-success bg-success-soft text-success',
                state === 'active' && 'border-ink text-ink',
                state === 'pending' && 'border-line text-ink-3',
              )}
            >
              {state === 'complete' ? (
                <Check aria-hidden className="size-3.5" />
              ) : state === 'active' && status !== 'done' ? (
                <Spinner className="size-3.5 border" />
              ) : (
                <Circle aria-hidden className="size-2 fill-current" />
              )}
            </span>
            <span className={cn(state === 'pending' ? 'text-ink-3' : 'text-ink')}>
              {step.label}
              <span className="sr-only">
                {state === 'complete' ? ' (done)' : state === 'active' ? ' (in progress)' : ''}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
