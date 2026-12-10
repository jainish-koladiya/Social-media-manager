import { type Brand, type BrandInput, BrandInputSchema } from '@acs/contracts';
import type { WriterBrand } from '@acs/prompts';
import { Injectable } from '@nestjs/common';
import type { Brand as BrandRow } from '@prisma/client';

import { PrismaService } from '../../../platform/database';
import { Errors } from '../../../platform/http';
import { PlansService } from '../../billing';

function toBrand(row: BrandRow): Brand {
  const colors = BrandInputSchema.shape.colors.parse(row.colors);
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    voice: row.voice,
    audience: row.audience,
    website: row.website,
    colors,
    bannedPhrases: row.bannedPhrases,
  };
}

@Injectable()
export class BrandService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
  ) {}

  async list(workspaceId: string): Promise<Brand[]> {
    const rows = await this.prisma.brand.findMany({
      where: { workspaceId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toBrand);
  }

  async create(workspaceId: string, input: BrandInput): Promise<Brand> {
    const [{ limits }, count] = await Promise.all([
      this.plans.planFor(workspaceId),
      this.prisma.brand.count({ where: { workspaceId, deletedAt: null } }),
    ]);
    if (count >= limits.brands) {
      throw Errors.conflict(
        `Your plan includes ${limits.brands} brand${limits.brands === 1 ? '' : 's'}. Upgrade to add more.`,
      );
    }
    const row = await this.prisma.brand.create({ data: { workspaceId, ...input } });
    return toBrand(row);
  }

  async update(workspaceId: string, brandId: string, input: BrandInput): Promise<Brand> {
    const { count } = await this.prisma.brand.updateMany({
      where: { id: brandId, workspaceId, deletedAt: null },
      data: input,
    });
    if (count === 0) throw Errors.notFound('Brand');
    return toBrand(await this.prisma.brand.findUniqueOrThrow({ where: { id: brandId } }));
  }

  async remove(workspaceId: string, brandId: string): Promise<void> {
    const { count } = await this.prisma.brand.updateMany({
      where: { id: brandId, workspaceId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count === 0) throw Errors.notFound('Brand');
  }

  /** Brand context for the writer prompt. Null when no brand is selected. */
  async forWriter(workspaceId: string, brandId: string | null): Promise<WriterBrand | null> {
    if (!brandId) return null;
    const row = await this.prisma.brand.findFirst({
      where: { id: brandId, workspaceId, deletedAt: null },
    });
    if (!row) return null;
    return {
      name: row.name,
      voice: row.voice,
      audience: row.audience,
      bannedPhrases: row.bannedPhrases,
    };
  }

  async exists(workspaceId: string, brandId: string): Promise<boolean> {
    const count = await this.prisma.brand.count({
      where: { id: brandId, workspaceId, deletedAt: null },
    });
    return count > 0;
  }
}
