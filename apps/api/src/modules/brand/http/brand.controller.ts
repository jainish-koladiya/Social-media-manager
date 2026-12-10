import { type Brand, type BrandInput, BrandInputSchema } from '@acs/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';

import { ZodPipe } from '../../../platform/http';
import { CurrentMembership, type Membership, MinRole } from '../../../platform/security';
import { WorkspaceGuard } from '../../workspace';
import { BrandService } from '../application/brand.service';

@UseGuards(WorkspaceGuard)
@Controller('v1/workspaces/:workspaceId/brands')
export class BrandController {
  constructor(private readonly brands: BrandService) {}

  @Get()
  list(@CurrentMembership() membership: Membership): Promise<Brand[]> {
    return this.brands.list(membership.workspaceId);
  }

  @MinRole('editor')
  @Post()
  create(
    @CurrentMembership() membership: Membership,
    @Body(new ZodPipe(BrandInputSchema)) body: BrandInput,
  ): Promise<Brand> {
    return this.brands.create(membership.workspaceId, body);
  }

  @MinRole('editor')
  @Put(':brandId')
  update(
    @CurrentMembership() membership: Membership,
    @Param('brandId', ParseUUIDPipe) brandId: string,
    @Body(new ZodPipe(BrandInputSchema)) body: BrandInput,
  ): Promise<Brand> {
    return this.brands.update(membership.workspaceId, brandId, body);
  }

  @MinRole('admin')
  @Delete(':brandId')
  @HttpCode(204)
  async remove(
    @CurrentMembership() membership: Membership,
    @Param('brandId', ParseUUIDPipe) brandId: string,
  ): Promise<void> {
    await this.brands.remove(membership.workspaceId, brandId);
  }
}
