import { ERROR_CODES, type ErrorCode } from '@acs/contracts';

/**
 * The only error type business code throws. The global exception filter
 * turns it into the `{ error: { code, message } }` envelope.
 */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const Errors = {
  validation: (message: string, details?: unknown) =>
    new AppError(ERROR_CODES.VALIDATION_FAILED, message, 400, details),
  unauthenticated: (message = 'Sign in to continue.') =>
    new AppError(ERROR_CODES.UNAUTHENTICATED, message, 401),
  forbidden: (message = 'You do not have access to this.') =>
    new AppError(ERROR_CODES.FORBIDDEN, message, 403),
  notFound: (what: string) => new AppError(ERROR_CODES.NOT_FOUND, `${what} not found.`, 404),
  conflict: (message: string) => new AppError(ERROR_CODES.CONFLICT, message, 409),
  insufficientCredits: (needed: number, balance: number) =>
    new AppError(
      ERROR_CODES.INSUFFICIENT_CREDITS,
      `This needs ${needed} credit${needed === 1 ? '' : 's'}; you have ${balance}.`,
      402,
      { needed, balance },
    ),
  rateLimited: (retryAfterSeconds: number) =>
    new AppError(ERROR_CODES.RATE_LIMITED, 'Too many requests. Try again shortly.', 429, {
      retryAfterSeconds,
    }),
  idempotencyConflict: (message: string) =>
    new AppError(ERROR_CODES.IDEMPOTENCY_CONFLICT, message, 422),
} as const;
