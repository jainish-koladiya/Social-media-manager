import type { Role, SessionUser } from '@acs/contracts';
import {
  type ExecutionContext,
  SetMetadata,
  UseGuards,
  UseInterceptors,
  applyDecorators,
  createParamDecorator,
} from '@nestjs/common';
import type { Request } from 'express';

import { Errors } from '../http/errors';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { IS_PUBLIC, MIN_ROLE, RATE_LIMIT } from './metadata';
import { RateLimitGuard } from './rate-limit.guard';
import type { Membership } from './request-context';

export { IS_PUBLIC, MIN_ROLE, RATE_LIMIT } from './metadata';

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

/** Attaches the rule and the guard that enforces it (runs after the global SessionGuard). */
export const RateLimit = (rule: RateLimitRule) =>
  applyDecorators(SetMetadata(RATE_LIMIT, rule), UseGuards(RateLimitGuard));

/** Requires an Idempotency-Key header and replays the first response for retries. */
export const Idempotent = () => UseInterceptors(IdempotencyInterceptor);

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
