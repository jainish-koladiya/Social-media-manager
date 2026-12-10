import { Module } from '@nestjs/common';

import { ConfigModule } from './config';
import { DatabaseModule } from './database';
import { LoggerModule } from './observability';
import { QueueModule } from './queue';
import { RealtimeModule } from './realtime';
import { RedisModule } from './redis';

/** Infrastructure shared by the API and the worker processes. */
@Module({
  imports: [ConfigModule, LoggerModule, DatabaseModule, RedisModule, QueueModule, RealtimeModule],
})
export class PlatformModule {}
