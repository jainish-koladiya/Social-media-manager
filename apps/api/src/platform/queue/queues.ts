export const QUEUES = {
  /** One job per generation run: research -> write -> review. */
  generation: 'generation',
  /** Scheduled housekeeping, e.g. the stuck-run sweeper. */
  maintenance: 'maintenance',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export interface GenerationJobData {
  runId: string;
}

export const GENERATION_JOB = 'run' as const;
export const SWEEP_STUCK_RUNS_JOB = 'sweep-stuck-runs' as const;
