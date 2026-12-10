import { Controller, Get, HttpCode, Inject, ServiceUnavailableException } from '@nestjs/common';
import type { Redis } from 'ioredis';

import { PrismaService } from '../database';
import { REDIS } from '../redis';
import { Public } from '../security';

interface HealthReport {
  status: 'ok' | 'degraded';
  checks: Record<'database' | 'redis', 'up' | 'down'>;
}

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  /** Liveness + readiness for the load balancer. 503 when a dependency is down. */
  @Public()
  @Get()
  @HttpCode(200)
  async check(): Promise<HealthReport> {
    const [database, redis] = await Promise.all([
      this.prisma.$queryRaw`SELECT 1`.then(
        () => 'up' as const,
        () => 'down' as const,
      ),
      this.redis.ping().then(
        () => 'up' as const,
        () => 'down' as const,
      ),
    ]);
    const report: HealthReport = {
      status: database === 'up' && redis === 'up' ? 'ok' : 'degraded',
      checks: { database, redis },
    };
    if (report.status !== 'ok') throw new ServiceUnavailableException(report);
    return report;
  }
}
