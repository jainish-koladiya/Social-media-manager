import {
  type SessionUser,
  type SignInRequest,
  SignInRequestSchema,
  type SignUpRequest,
  SignUpRequestSchema,
} from '@acs/contracts';
import { Body, Controller, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';

import { APP_CONFIG, type AppConfig } from '../../../platform/config';
import { ZodPipe } from '../../../platform/http';
import { CurrentUser, Public, RateLimit } from '../../../platform/security';
import { AuthService, type ClientMeta } from '../application/auth.service';
import { clearSessionCookie, setSessionCookie } from './session-cookie';

const VerifyEmailSchema = z.object({ token: z.string().min(1).max(100) });

function clientMeta(request: Request): ClientMeta {
  return { ip: request.ip ?? null, userAgent: request.get('user-agent') ?? null };
}

@Controller('v1/auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Public()
  @RateLimit({ bucket: 'sign-up', limit: 5, windowSeconds: 3600, by: 'ip' })
  @Post('sign-up')
  async signUp(
    @Body(new ZodPipe(SignUpRequestSchema)) body: SignUpRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: SessionUser }> {
    const session = await this.auth.signUp(body, clientMeta(request));
    setSessionCookie(response, this.config, session.token, session.expiresAt);
    return { user: session.user };
  }

  @Public()
  @RateLimit({ bucket: 'sign-in', limit: 10, windowSeconds: 600, by: 'ip' })
  @Post('sign-in')
  @HttpCode(200)
  async signIn(
    @Body(new ZodPipe(SignInRequestSchema)) body: SignInRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: SessionUser }> {
    const session = await this.auth.signIn(body, clientMeta(request));
    setSessionCookie(response, this.config, session.token, session.expiresAt);
    return { user: session.user };
  }

  @Post('sign-out')
  @HttpCode(204)
  async signOut(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    if (request.sessionId) await this.auth.signOut(request.sessionId);
    clearSessionCookie(response, this.config);
  }

  @Public()
  @RateLimit({ bucket: 'verify-email', limit: 20, windowSeconds: 600, by: 'ip' })
  @Post('verify-email')
  @HttpCode(200)
  async verifyEmail(
    @Body(new ZodPipe(VerifyEmailSchema)) body: z.infer<typeof VerifyEmailSchema>,
  ): Promise<{ user: SessionUser }> {
    return { user: await this.auth.verifyEmail(body.token) };
  }

  @RateLimit({ bucket: 'resend-verification', limit: 3, windowSeconds: 3600, by: 'user' })
  @Post('resend-verification')
  @HttpCode(204)
  async resendVerification(@CurrentUser() user: SessionUser): Promise<void> {
    await this.auth.resendVerification(user.id);
  }
}
