import { Injectable } from '@nestjs/common'
import { createHmac } from 'node:crypto'
import { PrismaService } from '../prisma/prisma.service'
import { TenantQuotaService } from './tenant-quota.service'

@Injectable()
export class WebhooksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantQuota: TenantQuotaService,
  ) {}

  async enqueueEvent(params: { tenantId: string; event: string; payload: any }) {
    const endpoints = await this.prisma.webhookEndpoint.findMany({
      where: { tenantId: params.tenantId, active: true },
    })

    const targets = endpoints.filter((ep) => {
      const subscribed = ep.events.split(',').map((e) => e.trim())
      return subscribed.includes(params.event)
    })
    await this.tenantQuota.assertWebhookDeliveriesAllowed(params.tenantId, targets.length)

    for (const ep of targets) {
      await this.prisma.webhookDelivery.create({
        data: {
          tenantId: params.tenantId,
          endpointId: ep.id,
          event: params.event,
          payload: params.payload ?? {},
          status: 'pending',
          attempts: 0,
        },
      })
    }
  }

  sign(secret: string, rawBody: string) {
    return createHmac('sha256', secret).update(rawBody).digest('hex')
  }
}

