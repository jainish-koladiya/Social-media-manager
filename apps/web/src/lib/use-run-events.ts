'use client';

import { type Run, RunEventSchema, type RunStatus } from '@acs/contracts';
import { useEffect, useState } from 'react';

import { MOCK_API, api } from './api';

export interface RunProgress {
  status: RunStatus | null;
  ideaId: string | null;
  error: { code: string; message: string } | null;
}

const POLL_MS = 2000;

/**
 * Follows a run over Server-Sent Events. If the stream cannot be kept open
 * (proxy, network), falls back to polling the run until it finishes.
 */
export function useRunEvents(workspaceId: string, runId: string | null): RunProgress {
  const [progress, setProgress] = useState<RunProgress>({
    status: null,
    ideaId: null,
    error: null,
  });

  useEffect(() => {
    if (!runId) return;
    setProgress({ status: 'queued', ideaId: null, error: null });

    let stopped = false;
    let finished = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    const base = `/v1/workspaces/${workspaceId}/runs/${runId}`;

    const poll = async (): Promise<void> => {
      if (stopped) return;
      try {
        const run = await api<Run>(base);
        if (stopped) return;
        if (run.status === 'done') {
          finished = true;
          setProgress({ status: 'done', ideaId: run.ideaId, error: null });
          return;
        }
        if (run.status === 'failed') {
          finished = true;
          setProgress({
            status: 'failed',
            ideaId: run.ideaId,
            error: { code: 'FAILED', message: run.error ?? 'The run failed.' },
          });
          return;
        }
        setProgress((current) => ({ ...current, status: run.status }));
      } catch {
        // Keep polling through transient errors.
      }
      pollTimer = setTimeout(() => void poll(), POLL_MS);
    };

    if (MOCK_API) {
      // Mock mode has no SSE server; polling shows the same progress.
      void poll();
      return () => {
        stopped = true;
        if (pollTimer) clearTimeout(pollTimer);
      };
    }

    const source = new EventSource(`/api${base}/events`);
    source.onmessage = (message: MessageEvent<string>) => {
      let data: unknown;
      try {
        data = JSON.parse(message.data);
      } catch {
        return;
      }
      const parsed = RunEventSchema.safeParse(data);
      if (!parsed.success) return;
      const event = parsed.data;
      if (event.type === 'status') {
        setProgress((current) => ({ ...current, status: event.status }));
      } else if (event.type === 'done') {
        finished = true;
        setProgress({ status: 'done', ideaId: event.ideaId, error: null });
        source.close();
      } else {
        finished = true;
        setProgress((current) => ({
          ...current,
          status: 'failed',
          error: { code: event.code, message: event.message },
        }));
        source.close();
      }
    };
    source.onerror = () => {
      // The server closes the stream after done/failed; only poll if we are not finished.
      source.close();
      if (!finished && !stopped) void poll();
    };

    return () => {
      stopped = true;
      source.close();
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [workspaceId, runId]);

  return progress;
}
