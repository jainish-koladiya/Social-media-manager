import { Module } from '@nestjs/common';

import { CreditsService } from './application/credits.service';

@Module({
  providers: [CreditsService],
  exports: [CreditsService],
})
export class CreditsModule {}
