import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Redis } from 'ioredis';

import { Errors } from '../http/errors';
import { REDIS } from '../redis';
import type { RateLimitRule } from './decorators';
import { RATE_LIMIT } from './metadata';

/**
 * Fixed-window counter in Redis. Applied per route through @RateLimit(),
 * which also attaches this guard, so it runs after the global SessionGuard
 * and can count per user.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.getAllAndOverride<RateLimitRule | undefined>(RATE_LIMIT, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!rule) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const subject =
      rule.by === 'user' && request.user ? `u:${request.user.id}` : `ip:${request.ip}`;
    const window = Math.floor(Date.now() / 1000 / rule.windowSeconds);
    const key = `rl:${rule.bucket}:${subject}:${window}`;

    const [[, count], [, ttl]] = (await this.redis
      .multi()
      .incr(key)
      .expire(key, rule.windowSeconds, 'NX')
      .ttl(key)
      .exec()) as [[null, number], [null, number], [null, number]];

    if (count > rule.limit) {
      throw Errors.rateLimited(Math.max(1, ttl));
    }
    return true;
  }
}
