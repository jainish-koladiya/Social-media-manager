import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';

import { type GenerationJobData, QUEUES } from '../../../platform/queue';
import { GenerationPipeline } from '../application/generation.pipeline';

/**
 * Concurrency is per worker process. Runs are I/O bound (waiting on the
 * model), so one process handles many at once. The limiter caps starts
 * per minute across all workers, protecting the provider's rate limit.
 */
@Processor(QUEUES.generation, {
  concurrency: 20,
  limiter: { max: 120, duration: 60_000 },
})
export class GenerationProcessor extends WorkerHost {
  constructor(private readonly pipeline: GenerationPipeline) {
    super();
  }

  async process(job: Job<GenerationJobData>): Promise<void> {
    const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
    await this.pipeline.execute(job.data.runId, { finalAttempt });
  }
}
