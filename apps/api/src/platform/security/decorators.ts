import type { Role, SessionUser } from '@acs/contracts';
import { type ExecutionContext, SetMetadata, createParamDecorator } from '@nestjs/common';
import type { Request } from 'express';

import { Errors } from '../http/errors';
import type { Membership } from './request-context';

export const IS_PUBLIC = 'acs:isPublic';
export const MIN_ROLE = 'acs:minRole';
export const RATE_LIMIT = 'acs:rateLimit';

/** Skip the session guard (sign-in, health, webhooks). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Lowest workspace role allowed on a route guarded by WorkspaceGuard. Default: viewer. */
export const MinRole = (role: Role) => SetMetadata(MIN_ROLE, role);

export interface RateLimitRule {
  /** Bucket name, e.g. "auth" or "generate". */
  bucket: string;
  limit: number;
  windowSeconds: number;
  /** Count per client IP (anonymous routes) or per signed-in user. */
  by: 'ip' | 'user';
}

export const RateLimit = (rule: RateLimitRule) => SetMetadata(RATE_LIMIT, rule);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): SessionUser => {
    const request = ctx.switchToHttp().getRequest<Request>();
    if (!request.user) throw Errors.unauthenticated();
    return request.user;
  },
);

export const CurrentMembership = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Membership => {
    const request = ctx.switchToHttp().getRequest<Request>();
    if (!request.membership) throw Errors.forbidden();
    return request.membership;
  },
);
