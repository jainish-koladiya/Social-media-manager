import { Module } from '@nestjs/common';

import { PlatformModule } from './platform/platform.module';

/** The background worker process. */
@Module({
  imports: [PlatformModule],
})
export class WorkerModule {}
