import { Module } from '@nestjs/common';

import { UsageModule } from '../usage';
import { ReviewService } from './application/review.service';

@Module({
  imports: [UsageModule],
  providers: [ReviewService],
  exports: [ReviewService],
})
export class ReviewModule {}
