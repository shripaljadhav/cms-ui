import { OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets'
import type { Server } from 'socket.io'
import { PrismaService } from '../prisma/prisma.service'

@WebSocketGateway({ cors: true, namespace: '/ws' })
export class PipelineGateway implements OnModuleInit, OnModuleDestroy {
  @WebSocketServer()
  server!: Server

  private timer?: NodeJS.Timeout
  private lastSent = new Map<string, string>()

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), 1000)
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer)
  }

  private async tick() {
    // Defensive: avoid crashing the whole API if DI/DB isn't ready yet.
    if (!this.prisma?.pipelineJob) return

    let jobs: any[] = []
    try {
      jobs = await this.prisma.pipelineJob.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 50,
      })
    } catch {
      return
    }

    for (const job of jobs) {
      const key = job.id
      const fingerprint = `${job.status}:${job.progress}:${job.updatedAt.toISOString()}`
      if (this.lastSent.get(key) === fingerprint) continue
      this.lastSent.set(key, fingerprint)
      this.server.emit('pipeline.job', job)
    }
  }
}

