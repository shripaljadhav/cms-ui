import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { WebhooksService } from './webhooks.service'

@Injectable()
export class WebhookDispatcher implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout

  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooks: WebhooksService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), 1000)
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer)
  }

  private async tick() {
    // Defensive: avoid crashing the whole API if DI/DB isn't ready yet.
    if (!this.prisma?.webhookDelivery) return

    const now = new Date()
    let delivery: any = null
    try {
      delivery = await this.prisma.webhookDelivery.findFirst({
        where: { status: 'pending', nextAttemptAt: { lte: now } },
        orderBy: { nextAttemptAt: 'asc' },
        include: { endpoint: true },
      })
    } catch {
      return
    }
    if (!delivery) return

    const rawBody = JSON.stringify({
      id: delivery.id,
      event: delivery.event,
      ts: new Date().toISOString(),
      payload: delivery.payload,
    })
    const signature = this.webhooks.sign(delivery.endpoint.secret, rawBody)

    try {
      const res = await fetch(delivery.endpoint.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-ottcms-event': delivery.event,
          'x-ottcms-signature': signature,
        },
        body: rawBody,
      })

      if (res.ok) {
        await this.prisma.webhookDelivery.update({
          where: { id: delivery.id },
          data: { status: 'succeeded', attempts: { increment: 1 }, lastStatus: res.status, lastError: null },
        })
        return
      }

      throw new Error(`HTTP ${res.status}`)
    } catch (err: any) {
      const nextAttempts = delivery.attempts + 1
      const backoffSec = Math.min(60, Math.pow(2, Math.min(6, nextAttempts)))
      await this.prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: nextAttempts >= 10 ? 'failed' : 'pending',
          attempts: { increment: 1 },
          lastError: String(err?.message ?? err),
          nextAttemptAt: new Date(Date.now() + backoffSec * 1000),
        },
      })
    }
  }
}

