import { Controller, Get } from '@nestjs/common'
import { Public } from './auth/public.decorator'
import { PrismaService } from './prisma/prisma.service'

@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('/health')
  health() {
    return { ok: true }
  }

  /** Liveness vs readiness: confirms DB connectivity for orchestrators and load balancers. */
  @Public()
  @Get('/health/ready')
  async ready() {
    await this.prisma.$queryRaw`SELECT 1`
    return { ok: true, ready: true }
  }
}

