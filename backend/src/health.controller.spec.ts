import { Test } from '@nestjs/testing'
import { HealthController } from './health.controller'
import { PrismaService } from './prisma/prisma.service'

describe('HealthController', () => {
  let controller: HealthController
  let prisma: { $queryRaw: jest.Mock }

  beforeEach(async () => {
    prisma = { $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]) }
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile()

    controller = moduleRef.get(HealthController)
  })

  it('returns liveness payload', () => {
    expect(controller.health()).toEqual({ ok: true })
  })

  it('ready checks database', async () => {
    await expect(controller.ready()).resolves.toEqual({ ok: true, ready: true })
    expect(prisma.$queryRaw).toHaveBeenCalled()
  })
})
