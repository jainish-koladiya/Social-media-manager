import type { PlanCode } from '@acs/contracts';
import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '../../../platform/database';
import { CreditsService } from '../../credits';

export const PlanLimitsSchema = z.object({
  seats: z.number().int().positive(),
  brands: z.number().int().positive(),
  liveResearch: z.boolean(),
  aiImages: z.boolean(),
  writerModel: z.enum(['fast', 'lite']),
});
export type PlanLimits = z.infer<typeof PlanLimitsSchema>;

export interface WorkspacePlan {
  code: PlanCode;
  monthlyCredits: number;
  limits: PlanLimits;
}

@Injectable()
export class PlansService {
  private readonly logger = new Logger(PlansService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
  ) {}

  /** The active plan for a workspace; falls back to free when there is no subscription. */
  async planFor(workspaceId: string): Promise<WorkspacePlan> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { workspaceId },
      include: { plan: true },
    });
    const plan =
      subscription && subscription.status !== 'canceled'
        ? subscription.plan
        : await this.prisma.plan.findUniqueOrThrow({ where: { code: 'free' } });
    return {
      code: plan.code,
      monthlyCredits: plan.monthlyCredits,
      limits: PlanLimitsSchema.parse(plan.limits),
    };
  }

  async planCodesFor(workspaceIds: string[]): Promise<Map<string, PlanCode>> {
    const rows = await this.prisma.subscription.findMany({
      where: { workspaceId: { in: workspaceIds }, status: { not: 'canceled' } },
      select: { workspaceId: true, planCode: true },
    });
    const map = new Map<string, PlanCode>(workspaceIds.map((id) => [id, 'free']));
    for (const row of rows) map.set(row.workspaceId, row.planCode);
    return map;
  }

  /**
   * Starts a new workspace on the free plan and grants its first month of
   * credits. Idempotent: the grant happens only when the subscription is new.
   */
  async activateFreePlan(workspaceId: string): Promise<void> {
    const existing = await this.prisma.subscription.findUnique({ where: { workspaceId } });
    if (existing) return;

    const plan = await this.prisma.plan.findUniqueOrThrow({ where: { code: 'free' } });
    const subscription = await this.prisma.subscription.create({
      data: { workspaceId, planCode: 'free', status: 'active', provider: 'none' },
    });
    await this.credits.grant(workspaceId, plan.monthlyCredits, 'plan_grant', {
      type: 'subscription',
      id: subscription.id,
    });
    this.logger.log({ workspaceId }, 'Free plan activated');
  }
}
