import { type INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { configureApp } from '../src/bootstrap/configure-app'
import { HealthController } from '../src/health.controller'
import { PrismaService } from '../src/prisma/prisma.service'

describe('App (e2e)', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
          },
        },
      ],
    }).compile()

    app = moduleRef.createNestApplication()
    configureApp(app)
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /health', () => {
    return request(app.getHttpServer()).get('/health').expect(200).expect({ ok: true })
  })

  it('GET /health/ready', () => {
    return request(app.getHttpServer()).get('/health/ready').expect(200).expect({
      ok: true,
      ready: true,
    })
  })

  it('propagates x-request-id', async () => {
    const res = await request(app.getHttpServer()).get('/health').set('X-Request-Id', 'trace-abc')
    expect(res.headers['x-request-id']).toBe('trace-abc')
  })
})
