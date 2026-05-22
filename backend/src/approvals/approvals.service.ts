import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { ApprovalStatus, Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { applySensitiveChange, assertCreatePayloadValid, SENSITIVE_ACTIONS } from './sensitive-change.applier'
import { isSensitiveApprovalRequired } from './sensitive-guard'

function normEmail(s: string): string {
  return s.trim().toLowerCase()
}

@Injectable()
export class ApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(key: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  governance() {
    return {
      requireApprovalForSensitiveConfig: isSensitiveApprovalRequired(),
      supportedSensitiveActions: [...SENSITIVE_ACTIONS],
    }
  }

  async list(tenantKey: string, status?: string) {
    const t = await this.tenant(tenantKey)
    return this.prisma.approvalRequest.findMany({
      where: { tenantId: t.id, ...(status ? { status: status as ApprovalStatus } : {}) },
      orderBy: { createdAt: 'desc' },
    })
  }

  async create(
    tenantKey: string,
    data: { requestedBy: string; action: string; targetType: string; targetId: string; payload: unknown },
  ) {
    const t = await this.tenant(tenantKey)
    if (SENSITIVE_ACTIONS.includes(data.action as (typeof SENSITIVE_ACTIONS)[number])) {
      assertCreatePayloadValid(data.action, data.payload)
    }
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000)
    return this.prisma.approvalRequest.create({
      data: {
        tenantId: t.id,
        requestedBy: data.requestedBy.trim(),
        action: data.action.trim(),
        targetType: data.targetType.trim(),
        targetId: data.targetId.trim(),
        payload: data.payload as Prisma.InputJsonValue,
        expiresAt,
      },
    })
  }

  async approve(tenantKey: string, id: string, reviewedByRaw: string, reviewNote?: string) {
    const t = await this.tenant(tenantKey)
    const reviewedBy = reviewedByRaw.trim()
    if (!reviewedBy) throw new BadRequestException('reviewedBy is required')

    const row = await this.prisma.approvalRequest.findFirst({
      where: { id, tenantId: t.id },
    })
    if (!row) throw new NotFoundException('Approval request not found')

    if (row.status !== ApprovalStatus.requested) {
      throw new BadRequestException(`Request is not pending (status=${row.status})`)
    }
    if (new Date() > row.expiresAt) {
      await this.prisma.approvalRequest.update({
        where: { id },
        data: { status: ApprovalStatus.expired, reviewedBy, reviewNote: reviewNote ?? 'Expired' },
      })
      throw new BadRequestException('Approval request has expired')
    }

    if (isSensitiveApprovalRequired()) {
      if (normEmail(reviewedBy) === normEmail(row.requestedBy)) {
        throw new ForbiddenException(
          'Four-eyes: reviewer must be a different person than the requester (REQUIRE_APPROVAL_SENSITIVE_CONFIG=1).',
        )
      }
    }

    if (SENSITIVE_ACTIONS.includes(row.action as (typeof SENSITIVE_ACTIONS)[number])) {
      return this.prisma.$transaction(async (tx) => {
        await applySensitiveChange(tx, t.id, row.action, row.targetId, row.payload as Prisma.JsonValue)
        return tx.approvalRequest.update({
          where: { id },
          data: {
            status: ApprovalStatus.applied,
            reviewedBy,
            reviewNote: reviewNote ?? undefined,
            updatedAt: new Date(),
          },
        })
      })
    }

    return this.prisma.approvalRequest.update({
      where: { id },
      data: {
        status: ApprovalStatus.approved,
        reviewedBy,
        reviewNote: reviewNote ?? undefined,
        updatedAt: new Date(),
      },
    })
  }

  async reject(tenantKey: string, id: string, reviewedByRaw: string, reviewNote: string) {
    const t = await this.tenant(tenantKey)
    const reviewedBy = reviewedByRaw.trim()
    if (!reviewedBy) throw new BadRequestException('reviewedBy is required')

    const row = await this.prisma.approvalRequest.findFirst({
      where: { id, tenantId: t.id },
    })
    if (!row) throw new NotFoundException('Approval request not found')

    if (row.status !== ApprovalStatus.requested) {
      throw new BadRequestException(`Request is not pending (status=${row.status})`)
    }

    return this.prisma.approvalRequest.update({
      where: { id },
      data: {
        status: ApprovalStatus.rejected,
        reviewedBy,
        reviewNote,
        updatedAt: new Date(),
      },
    })
  }
}
