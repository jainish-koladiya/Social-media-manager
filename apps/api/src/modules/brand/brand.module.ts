import { Module } from '@nestjs/common';

import { BillingModule } from '../billing';
import { WorkspaceModule } from '../workspace';
import { BrandService } from './application/brand.service';
import { BrandController } from './http/brand.controller';

@Module({
  imports: [WorkspaceModule, BillingModule],
  controllers: [BrandController],
  providers: [BrandService],
  exports: [BrandService],
})
export class BrandModule {}
