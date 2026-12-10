import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

import { APP_CONFIG, type AppConfig } from '../../../platform/config';
import { Errors } from '../../../platform/http';
import { IS_PUBLIC } from '../../../platform/security';
import { AuthService } from '../application/auth.service';
import { setSessionCookie } from './session-cookie';

/** Global guard: every route needs a valid session unless marked @Public(). */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;

    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const token: unknown = request.cookies?.[this.config.SESSION_COOKIE_NAME];
    const session = await this.auth.authenticate(token);
    if (!session) throw Errors.unauthenticated();

    request.user = session.user;
    request.sessionId = session.sessionId;
    if (session.renewedUntil && typeof token === 'string') {
      setSessionCookie(http.getResponse<Response>(), this.config, token, session.renewedUntil);
    }
    return true;
  }
}
