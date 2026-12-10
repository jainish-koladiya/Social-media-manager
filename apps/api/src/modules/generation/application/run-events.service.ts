import type { RunEvent } from '@acs/contracts';
import { Injectable, Logger } from '@nestjs/common';

import { RealtimeService } from '../../../platform/realtime';

export const runChannel = (runId: string): string => `run:${runId}`;

/** Publishes run progress; the API's SSE endpoint relays it to the browser. */
@Injectable()
export class RunEventsService {
  private readonly logger = new Logger(RunEventsService.name);

  constructor(private readonly realtime: RealtimeService) {}

  async publish(event: RunEvent): Promise<void> {
    try {
      await this.realtime.publish(runChannel(event.runId), event);
    } catch (error) {
      // Progress events are best effort; the browser also polls GET /runs/:id.
      this.logger.warn({ err: error, runId: event.runId }, 'Failed to publish run event');
    }
  }

  subscribe(runId: string, listener: (payload: unknown) => void): () => void {
    return this.realtime.subscribe(runChannel(runId), listener);
  }
}
