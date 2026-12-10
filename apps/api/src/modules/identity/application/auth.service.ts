import type { SessionUser, SignInRequest, SignUpRequest } from '@acs/contracts';
import { ERROR_CODES } from '@acs/contracts';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { User } from '@prisma/client';

import { APP_CONFIG, type AppConfig } from '../../../platform/config';
import { EMAIL_SENDER, type EmailSender } from '../../../platform/email';
import { AppError, Errors } from '../../../platform/http';
import { getDummyHash, hashPassword, needsRehash, verifyPassword } from '../domain/password';
import { isExpired, refreshDecision, sessionExpiry } from '../domain/session-policy';
import { generateToken, hashToken, isWellFormedToken } from '../domain/tokens';
import { IdentityRepository } from '../infrastructure/identity.repository';

const EMAIL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export interface ClientMeta {
  ip: string | null;
  userAgent: string | null;
}

export interface IssuedSession {
  user: SessionUser;
  token: string;
  expiresAt: Date;
}

export interface AuthenticatedSession {
  user: SessionUser;
  sessionId: string;
  /** Set when the expiry slid forward and the cookie should be re-issued. */
  renewedUntil: Date | null;
}

export function toSessionUser(user: User): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    emailVerified: user.emailVerifiedAt !== null,
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly repository: IdentityRepository,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(EMAIL_SENDER) private readonly email: EmailSender,
  ) {}

  async signUp(input: SignUpRequest, meta: ClientMeta): Promise<IssuedSession> {
    if (await this.repository.findUserByEmail(input.email)) {
      throw Errors.conflict('An account with this email already exists. Sign in instead.');
    }
    const user = await this.repository.createUser({
      email: input.email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
    });
    await this.sendVerificationEmail(user).catch((error: unknown) =>
      // Sign-up must not fail because email is down; the user can resend.
      this.logger.error({ err: error, userId: user.id }, 'Verification email failed'),
    );
    return this.issueSession(user, meta);
  }

  async signIn(input: SignInRequest, meta: ClientMeta): Promise<IssuedSession> {
    const user = await this.repository.findUserByEmail(input.email);
    const valid = await verifyPassword(
      input.password,
      user?.passwordHash ?? (await getDummyHash()),
    );
    if (!user || !valid) {
      throw new AppError(ERROR_CODES.UNAUTHENTICATED, 'Email or password is incorrect.', 401);
    }
    if (needsRehash(user.passwordHash)) {
      await this.repository.updatePasswordHash(user.id, await hashPassword(input.password));
    }
    return this.issueSession(user, meta);
  }

  async signOut(sessionId: string): Promise<void> {
    await this.repository.deleteSession(sessionId);
  }

  /** Resolves a cookie token to a user. Returns null for anything invalid. */
  async authenticate(token: unknown, now = new Date()): Promise<AuthenticatedSession | null> {
    if (!isWellFormedToken(token)) return null;
    const session = await this.repository.findSessionByTokenHash(hashToken(token));
    if (!session) return null;
    if (isExpired(session, now)) {
      await this.repository.deleteSession(session.id);
      return null;
    }

    const decision = refreshDecision(session, now, this.config.SESSION_TTL_DAYS);
    if (decision.touch) {
      await this.repository.touchSession(session.id, {
        lastSeenAt: now,
        ...(decision.extendTo ? { expiresAt: decision.extendTo } : {}),
      });
    }
    return {
      user: toSessionUser(session.user),
      sessionId: session.id,
      renewedUntil: decision.extendTo,
    };
  }

  async verifyEmail(token: string): Promise<SessionUser> {
    if (!isWellFormedToken(token)) throw Errors.validation('This link is invalid.');
    const user = await this.repository.consumeEmailToken(hashToken(token), new Date());
    if (!user) throw Errors.validation('This link is invalid or has expired. Request a new one.');
    return toSessionUser(user);
  }

  async resendVerification(userId: string): Promise<void> {
    const user = await this.repository.findUserById(userId);
    if (!user) throw Errors.unauthenticated();
    if (user.emailVerifiedAt) return;
    await this.sendVerificationEmail(user);
  }

  private async issueSession(user: User, meta: ClientMeta): Promise<IssuedSession> {
    const token = generateToken();
    const expiresAt = sessionExpiry(new Date(), this.config.SESSION_TTL_DAYS);
    await this.repository.createSession({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt,
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
    });
    return { user: toSessionUser(user), token, expiresAt };
  }

  private async sendVerificationEmail(user: User): Promise<void> {
    const token = generateToken();
    await this.repository.createEmailToken({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
    });
    const link = `${this.config.WEB_ORIGIN}/verify-email?token=${encodeURIComponent(token)}`;
    await this.email.send({
      to: user.email,
      subject: 'Confirm your email for AI Content Studio',
      text: `Hi ${user.name},\n\nConfirm your email to start creating posts:\n${link}\n\nThis link expires in 24 hours. If you did not sign up, ignore this email.`,
      html: `<p>Hi ${escapeHtml(user.name)},</p><p>Confirm your email to start creating posts:</p><p><a href="${link}">Confirm email</a></p><p>This link expires in 24 hours. If you did not sign up, ignore this email.</p>`,
    });
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
