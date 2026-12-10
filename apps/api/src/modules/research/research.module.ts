import { Module } from '@nestjs/common';

import { UsageModule } from '../usage';
import { ResearchService } from './application/research.service';

@Module({
  imports: [UsageModule],
  providers: [ResearchService],
  exports: [ResearchService],
})
export class ResearchModule {}
