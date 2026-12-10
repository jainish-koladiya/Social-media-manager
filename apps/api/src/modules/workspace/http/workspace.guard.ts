import type { Role } from '@acs/contracts';
import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { Errors } from '../../../platform/http';
import { MIN_ROLE, hasRole } from '../../../platform/security';
import { WorkspaceService } from '../application/workspace.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * Tenant boundary for /v1/workspaces/:workspaceId/* routes. Resolves the
 * caller's membership, enforces @MinRole(), and exposes it as
 * request.membership. Non-members get 404 so workspace ids cannot be probed.
 */
@Injectable()
export class WorkspaceGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly workspaces: WorkspaceService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const workspaceId = request.params['workspaceId'];
    if (!request.user) throw Errors.unauthenticated();
    if (!workspaceId || !UUID.test(workspaceId)) throw Errors.notFound('Workspace');

    const membership = await this.workspaces.getMembership(request.user.id, workspaceId);
    if (!membership) throw Errors.notFound('Workspace');

    const required =
      this.reflector.getAllAndOverride<Role | undefined>(MIN_ROLE, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'viewer';
    if (!hasRole(membership.role, required)) {
      throw Errors.forbidden(`This needs the ${required} role or higher.`);
    }

    request.membership = membership;
    return true;
  }
}
