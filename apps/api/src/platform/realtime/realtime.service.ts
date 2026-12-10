import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { REDIS, REDIS_FACTORY, type RedisFactory } from '../redis';

type Listener = (payload: unknown) => void;

/**
 * Cross-process pub/sub over Redis. The worker publishes run events; any
 * API instance with an open SSE stream receives them. One subscriber
 * connection per process, fanned out in memory and ref-counted per channel.
 */
@Injectable()
export class RealtimeService implements OnApplicationShutdown {
  private readonly logger = new Logger(RealtimeService.name);
  private subscriber: Redis | null = null;
  private readonly listeners = new Map<string, Set<Listener>>();

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(REDIS_FACTORY) private readonly redisFactory: RedisFactory,
  ) {}

  async publish(channel: string, payload: unknown): Promise<void> {
    await this.redis.publish(channel, JSON.stringify(payload));
  }

  /** Returns an unsubscribe function. */
  subscribe(channel: string, listener: Listener): () => void {
    const subscriber = this.ensureSubscriber();
    let set = this.listeners.get(channel);
    if (!set) {
      set = new Set();
      this.listeners.set(channel, set);
      subscriber.subscribe(channel).catch((error: unknown) => {
        this.logger.error({ err: error, channel }, 'Subscribe failed');
      });
    }
    set.add(listener);

    return () => {
      const current = this.listeners.get(channel);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.listeners.delete(channel);
        subscriber.unsubscribe(channel).catch(() => undefined);
      }
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.subscriber?.quit();
  }

  private ensureSubscriber(): Redis {
    if (this.subscriber) return this.subscriber;
    const subscriber = this.redisFactory('subscriber');
    subscriber.on('message', (channel: string, message: string) => {
      const set = this.listeners.get(channel);
      if (!set) return;
      let payload: unknown;
      try {
        payload = JSON.parse(message);
      } catch {
        return;
      }
      for (const listener of set) listener(payload);
    });
    this.subscriber = subscriber;
    return subscriber;
  }
}
