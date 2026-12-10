import { createHash } from 'node:crypto';

import {
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Redis } from 'ioredis';
import { type Observable, catchError, concatMap, from, of, throwError } from 'rxjs';

import { Errors } from '../http/errors';
import { REDIS } from '../redis';

const TTL_SECONDS = 24 * 60 * 60;
const KEY_PATTERN = /^[A-Za-z0-9_-]{8,100}$/u;

interface StoredEntry {
  state: 'pending' | 'done';
  bodyHash: string;
  status?: number;
  response?: unknown;
}

/**
 * Makes POSTs that start paid work safe to retry. The client sends an
 * Idempotency-Key header; the first response is stored for 24 hours and
 * replayed for retries with the same key and body. A different body with a
 * reused key is rejected, and a concurrent duplicate gets 409.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const key = request.get('idempotency-key');

    if (!key || !KEY_PATTERN.test(key)) {
      return throwError(() =>
        Errors.validation('Send an Idempotency-Key header (8-100 letters, digits, - or _).'),
      );
    }

    const owner = request.user?.id ?? request.ip ?? 'anonymous';
    const route = `${request.method}:${request.route?.path ?? request.path}`;
    const redisKey = `idem:${owner}:${route}:${key}`;
    const bodyHash = createHash('sha256')
      .update(JSON.stringify(request.body ?? null))
      .digest('hex');

    return from(this.claim(redisKey, bodyHash)).pipe(
      concatMap((existing) => {
        if (existing) {
          if (existing.bodyHash !== bodyHash) {
            throw Errors.idempotencyConflict(
              'This Idempotency-Key was used with a different request.',
            );
          }
          if (existing.state === 'pending') {
            throw Errors.conflict('The same request is already being processed.');
          }
          response.status(existing.status ?? 200);
          return of(existing.response);
        }

        return next.handle().pipe(
          concatMap((result) =>
            from(
              this.redis.set(
                redisKey,
                JSON.stringify({
                  state: 'done',
                  bodyHash,
                  status: response.statusCode,
                  response: result,
                } satisfies StoredEntry),
                'EX',
                TTL_SECONDS,
              ),
            ).pipe(concatMap(() => of(result))),
          ),
          catchError((error: unknown) =>
            from(this.redis.del(redisKey)).pipe(concatMap(() => throwError(() => error))),
          ),
        );
      }),
    );
  }

  /** Returns the existing entry, or null after atomically claiming the key. */
  private async claim(redisKey: string, bodyHash: string): Promise<StoredEntry | null> {
    const pending: StoredEntry = { state: 'pending', bodyHash };
    const claimed = await this.redis.set(
      redisKey,
      JSON.stringify(pending),
      'EX',
      TTL_SECONDS,
      'NX',
    );
    if (claimed === 'OK') return null;
    const raw = await this.redis.get(redisKey);
    return raw ? (JSON.parse(raw) as StoredEntry) : null;
  }
}
