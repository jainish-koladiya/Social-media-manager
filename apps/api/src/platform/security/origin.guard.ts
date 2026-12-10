import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';

import { APP_CONFIG, type AppConfig } from '../config';
import { Errors } from '../http/errors';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * CSRF defence in depth (cookies are already SameSite=Lax): a state-changing
 * request that carries our session cookie must come from the web app origin.
 * Requests without the cookie (webhooks, server-to-server) are not affected.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowed: string;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.allowed = new URL(config.WEB_ORIGIN).origin;
  }

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method)) return true;

    const hasSession = Boolean(request.cookies?.[this.config.SESSION_COOKIE_NAME]);
    if (!hasSession) return true;

    const origin = originOf(request.get('origin')) ?? originOf(request.get('referer'));
    if (origin !== this.allowed) {
      throw Errors.forbidden('Request origin is not allowed.');
    }
    return true;
  }
}
