import { Injectable } from '@nestjs/common';

import { PrismaService, type Tx } from '../../../platform/database';
import { Errors } from '../../../platform/http';
import { type ReservationAction, transition } from '../domain/reservation';

export type GrantReason = 'plan_grant' | 'topup' | 'adjustment';

/**
 * The only writer of credit_accounts / credit_ledger / credit_reservations.
 * Every balance change happens under a row lock on the account, in the same
 * transaction as the ledger row that explains it.
 */
@Injectable()
export class CreditsService {
  constructor(private readonly prisma: PrismaService) {}

  async balance(workspaceId: string): Promise<number> {
    const account = await this.prisma.creditAccount.findUnique({ where: { workspaceId } });
    return account?.balance ?? 0;
  }

  async grant(
    workspaceId: string,
    amount: number,
    reason: GrantReason,
    ref?: { type: string; id: string },
  ): Promise<number> {
    if (!Number.isInteger(amount) || amount <= 0)
      throw new Error('Grant must be a positive integer.');
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockAccount(tx, workspaceId);
      return this.applyDelta(tx, workspaceId, balance, amount, reason, ref);
    });
  }

  /** Holds credits for a run. Throws INSUFFICIENT_CREDITS (402) when short. */
  async reserve(workspaceId: string, runId: string, amount: number): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const balance = await this.lockAccount(tx, workspaceId);
      if (balance < amount) throw Errors.insufficientCredits(amount, balance);
      await tx.creditReservation.create({ data: { runId, workspaceId, amount } });
      return this.applyDelta(tx, workspaceId, balance, -amount, 'reserve', {
        type: 'run',
        id: runId,
      });
    });
  }

  commit(runId: string): Promise<void> {
    return this.settle(runId, 'commit');
  }

  release(runId: string): Promise<void> {
    return this.settle(runId, 'release');
  }

  private async settle(runId: string, action: ReservationAction): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const reservation = await tx.creditReservation.findUnique({ where: { runId } });
      if (!reservation) return;

      // Lock the account first so concurrent settles of the same run serialize.
      const balance = await this.lockAccount(tx, reservation.workspaceId);
      const fresh = await tx.creditReservation.findUniqueOrThrow({ where: { runId } });
      const step = transition(fresh.status, action, fresh.amount);
      if (!step) return;

      await tx.creditReservation.update({ where: { runId }, data: { status: step.next } });
      if (step.refund > 0) {
        await this.applyDelta(tx, fresh.workspaceId, balance, step.refund, 'release', {
          type: 'run',
          id: runId,
        });
      }
    });
  }

  /** Ensures the account row exists, then locks it. Returns the current balance. */
  private async lockAccount(tx: Tx, workspaceId: string): Promise<number> {
    await tx.$executeRaw`
      INSERT INTO credit_accounts (workspace_id, balance, updated_at)
      VALUES (${workspaceId}::uuid, 0, now())
      ON CONFLICT (workspace_id) DO NOTHING`;
    const rows = await tx.$queryRaw<Array<{ balance: number }>>`
      SELECT balance FROM credit_accounts WHERE workspace_id = ${workspaceId}::uuid FOR UPDATE`;
    return rows[0]?.balance ?? 0;
  }

  private async applyDelta(
    tx: Tx,
    workspaceId: string,
    balance: number,
    delta: number,
    reason: GrantReason | 'reserve' | 'release',
    ref?: { type: string; id: string },
  ): Promise<number> {
    const balanceAfter = balance + delta;
    await tx.creditAccount.update({ where: { workspaceId }, data: { balance: balanceAfter } });
    await tx.creditLedger.create({
      data: {
        workspaceId,
        delta,
        balanceAfter,
        reason,
        refType: ref?.type ?? null,
        refId: ref?.id ?? null,
      },
    });
    return balanceAfter;
  }
}
