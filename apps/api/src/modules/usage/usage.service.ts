import { Injectable, Logger } from '@nestjs/common';

import type { LlmUsage } from '../../platform/ai';
import { PrismaService } from '../../platform/database';

export type UsageOperation = 'research' | 'write' | 'review' | 'image';

export interface UsageContext {
  workspaceId: string | null;
  runId: string | null;
  operation: UsageOperation;
}

/** Records every AI call for cost dashboards and per-workspace margins. */
@Injectable()
export class UsageService {
  private readonly logger = new Logger(UsageService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Never throws: losing a usage row must not fail a user's run. */
  async record(events: LlmUsage[], context: UsageContext): Promise<void> {
    if (events.length === 0) return;
    try {
      await this.prisma.aiUsageEvent.createMany({
        data: events.map((event) => ({
          workspaceId: context.workspaceId,
          runId: context.runId,
          operation: context.operation,
          provider: event.provider,
          model: event.model,
          inputTokens: event.inputTokens,
          outputTokens: event.outputTokens,
          costUsd: event.costUsd,
          latencyMs: event.latencyMs,
        })),
      });
    } catch (error) {
      this.logger.error({ err: error, ...context }, 'Failed to record AI usage');
    }
  }
}
