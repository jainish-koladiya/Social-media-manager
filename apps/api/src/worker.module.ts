import { Module } from '@nestjs/common';

import { EmailModule } from './integrations/email/email.module';
import { GeminiModule } from './integrations/gemini/gemini.module';
import { TavilyModule } from './integrations/tavily/tavily.module';
import { GenerationWorkerModule } from './modules/generation';
import { PlatformModule } from './platform/platform.module';

/** The background worker process. */
@Module({
  imports: [PlatformModule, EmailModule, GeminiModule, TavilyModule, GenerationWorkerModule],
})
export class WorkerModule {}
