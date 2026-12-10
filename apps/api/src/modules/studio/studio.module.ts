import { Module } from '@nestjs/common';

import { ResearchModule } from '../research';
import { ReviewModule } from '../review';
import { WorkspaceModule } from '../workspace';
import { StudioService } from './application/studio.service';
import { StudioController } from './http/studio.controller';

@Module({
  imports: [WorkspaceModule, ResearchModule, ReviewModule],
  controllers: [StudioController],
  providers: [StudioService],
  exports: [StudioService],
})
export class StudioModule {}
