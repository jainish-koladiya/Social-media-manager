import { Injectable } from '@nestjs/common';
import type { EmailVerificationToken, Session, User } from '@prisma/client';

import { PrismaService } from '../../../platform/database';

export type SessionWithUser = Session & { user: User };

@Injectable()
export class IdentityRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUserByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findUserById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  createUser(input: { email: string; name: string; passwordHash: string }): Promise<User> {
    return this.prisma.user.create({ data: input });
  }

  updatePasswordHash(userId: string, passwordHash: string): Promise<User> {
    return this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  }

  createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    ip: string | null;
    userAgent: string | null;
  }): Promise<Session> {
    return this.prisma.session.create({ data: input });
  }

  findSessionByTokenHash(tokenHash: string): Promise<SessionWithUser | null> {
    return this.prisma.session.findUnique({ where: { tokenHash }, include: { user: true } });
  }

  touchSession(id: string, data: { lastSeenAt: Date; expiresAt?: Date }): Promise<Session> {
    return this.prisma.session.update({ where: { id }, data });
  }

  async deleteSession(id: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id } });
  }

  async deleteExpiredSessions(now: Date): Promise<number> {
    const { count } = await this.prisma.session.deleteMany({ where: { expiresAt: { lte: now } } });
    return count;
  }

  createEmailToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<EmailVerificationToken> {
    return this.prisma.emailVerificationToken.create({ data: input });
  }

  /**
   * Marks the token used and the user verified in one transaction. Returns
   * null when the token is unknown, used or expired.
   */
  async consumeEmailToken(tokenHash: string, now: Date): Promise<User | null> {
    return this.prisma.$transaction(async (tx) => {
      const token = await tx.emailVerificationToken.findUnique({ where: { tokenHash } });
      if (!token || token.usedAt || token.expiresAt <= now) return null;

      const { count } = await tx.emailVerificationToken.updateMany({
        where: { id: token.id, usedAt: null },
        data: { usedAt: now },
      });
      if (count === 0) return null;

      return tx.user.update({
        where: { id: token.userId },
        data: { emailVerifiedAt: now },
      });
    });
  }
}
