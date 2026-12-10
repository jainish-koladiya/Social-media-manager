import { Global, Module } from '@nestjs/common';

import { loadConfig } from './env';
import { APP_CONFIG } from './tokens';

@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: () => loadConfig() }],
  exports: [APP_CONFIG],
})
export class ConfigModule {}
