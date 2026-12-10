import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';

import { APP_CONFIG, type AppConfig } from '../config';

/** Shared command connection (cache, counters, rate limits, publish). */
export const REDIS = Symbol('REDIS');

/** Factory for extra connections: subscribers and BullMQ need their own. */
export const REDIS_FACTORY = Symbol('REDIS_FACTORY');
export type RedisFactory = (name: string) => Redis;

@Global()
@Module({
  providers: [
    {
      provide: REDIS_FACTORY,
      inject: [APP_CONFIG],
      useFactory:
        (config: AppConfig): RedisFactory =>
        (name: string) =>
          new Redis(config.REDIS_URL, {
            connectionName: `acs:${name}`,
            // Required by BullMQ for blocking connections; harmless elsewhere.
            maxRetriesPerRequest: null,
            enableReadyCheck: true,
          }),
    },
    {
      provide: REDIS,
      inject: [REDIS_FACTORY],
      useFactory: (factory: RedisFactory) => factory('main'),
    },
  ],
  exports: [REDIS, REDIS_FACTORY],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async onApplicationShutdown(): Promise<void> {
    await this.redis.quit();
  }
}
