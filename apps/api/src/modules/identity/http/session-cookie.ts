import type { CookieOptions, Response } from 'express';

import type { AppConfig } from '../../../platform/config';

function baseOptions(config: AppConfig): CookieOptions {
  return {
    httpOnly: true,
    secure: config.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
  };
}

export function setSessionCookie(
  response: Response,
  config: AppConfig,
  token: string,
  expiresAt: Date,
): void {
  response.cookie(config.SESSION_COOKIE_NAME, token, {
    ...baseOptions(config),
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: Response, config: AppConfig): void {
  response.clearCookie(config.SESSION_COOKIE_NAME, baseOptions(config));
}
