import type { Role, WorkspaceSummary } from '@acs/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../platform/database';
import { Errors } from '../../../platform/http';
import type { Membership } from '../../../platform/security';
import { PlansService } from '../../billing';
import { CreditsService } from '../../credits';
import { workspaceSlug } from '../domain/slug';

const MAX_OWNED_WORKSPACES = 5;

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly credits: CreditsService,
  ) {}

  async create(userId: string, name: string): Promise<WorkspaceSummary> {
    const owned = await this.prisma.member.count({ where: { userId, role: 'owner' } });
    if (owned >= MAX_OWNED_WORKSPACES) {
      throw Errors.conflict(`You can own up to ${MAX_OWNED_WORKSPACES} workspaces.`);
    }

    const workspace = await this.prisma.workspace.create({
      data: {
        name,
        slug: workspaceSlug(name),
        createdById: userId,
        members: { create: { userId, role: 'owner' } },
      },
    });
    await this.plans.activateFreePlan(workspace.id);
    return this.summary(workspace.id, userId);
  }

  async listForUser(userId: string): Promise<WorkspaceSummary[]> {
    const memberships = await this.prisma.member.findMany({
      where: { userId },
      include: { workspace: true },
      orderBy: { createdAt: 'asc' },
    });
    const ids = memberships.map((membership) => membership.workspaceId);
    const [planCodes, balances] = await Promise.all([
      this.plans.planCodesFor(ids),
      Promise.all(ids.map((id) => this.credits.balance(id))),
    ]);

    return memberships.map((membership, index) => ({
      id: membership.workspace.id,
      name: membership.workspace.name,
      slug: membership.workspace.slug,
      role: membership.role as Role,
      plan: planCodes.get(membership.workspaceId) ?? 'free',
      creditBalance: balances[index] ?? 0,
    }));
  }

  async summary(workspaceId: string, userId: string): Promise<WorkspaceSummary> {
    const membership = await this.prisma.member.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      include: { workspace: true },
    });
    if (!membership) throw Errors.notFound('Workspace');
    const [plan, creditBalance] = await Promise.all([
      this.plans.planFor(workspaceId),
      this.credits.balance(workspaceId),
    ]);
    return {
      id: membership.workspace.id,
      name: membership.workspace.name,
      slug: membership.workspace.slug,
      role: membership.role as Role,
      plan: plan.code,
      creditBalance,
    };
  }

  /** Used by WorkspaceGuard on every workspace-scoped request. */
  async getMembership(userId: string, workspaceId: string): Promise<Membership | null> {
    const member = await this.prisma.member.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!member) return null;
    const plan = await this.plans.planFor(workspaceId);
    return { workspaceId, userId, role: member.role as Role, plan: plan.code };
  }
}
