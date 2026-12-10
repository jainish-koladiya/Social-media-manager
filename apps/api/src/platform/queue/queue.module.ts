import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';

import { REDIS_FACTORY, type RedisFactory } from '../redis';
import { QUEUES } from './queues';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [REDIS_FACTORY],
      useFactory: (factory: RedisFactory) => ({
        connection: factory('bullmq'),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { age: 24 * 3600, count: 5_000 },
          removeOnFail: { age: 7 * 24 * 3600 },
        },
      }),
    }),
    BullModule.registerQueue({ name: QUEUES.generation }, { name: QUEUES.maintenance }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
