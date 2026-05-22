import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class ComplianceService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(tenantKey: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    const unclassifiedCount = await this.prisma.content.count({
      where: {
        tenantId: tenant.id,
        contentClassification: null,
      },
    })

    const allCases = await this.prisma.gROCase.findMany({
      where: { tenantId: tenant.id },
    })

    const openCasesCount = allCases.filter((c) => c.status === 'submitted' || c.status === 'acknowledged').length

    const now = new Date()
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    const fifteenDaysAgo = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000)

    const slaBreachedCount = allCases.filter((c) => {
      if (c.status === 'submitted' && c.createdAt < twentyFourHoursAgo) return true
      if (c.status === 'acknowledged' && c.acknowledgedAt && c.acknowledgedAt < fifteenDaysAgo) return true
      return false
    }).length

    const officers = await this.prisma.complianceOfficer.findMany({
      where: { tenantId: tenant.id },
    })

    const requiredRoles = ['chief_compliance', 'nodal_contact', 'gro']
    const officerRosterComplete = requiredRoles.every((role) => officers.some((o) => o.role === role))

    return {
      unclassifiedCount,
      openCasesCount,
      slaBreachedCount,
      officerRosterComplete,
    }
  }

  async listCases(
    tenantKey: string,
    filters?: {
      status?: string
      level?: string
    },
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    return this.prisma.gROCase.findMany({
      where: {
        tenantId: tenant.id,
        ...(filters?.status ? { status: filters.status as any } : {}),
        ...(filters?.level ? { level: filters.level as any } : {}),
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createCase(
    tenantKey: string,
    data: {
      complainant: string
      email: string
      contentId?: string
      description: string
    },
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    return this.prisma.gROCase.create({
      data: {
        tenantId: tenant.id,
        complainant: data.complainant,
        email: data.email,
        contentId: data.contentId,
        description: data.description,
        status: 'submitted',
      },
    })
  }

  async acknowledgeCase(id: string) {
    return this.prisma.gROCase.update({
      where: { id },
      data: {
        acknowledgedAt: new Date(),
        status: 'acknowledged',
      },
    })
  }

  async resolveCase(id: string, note: string) {
    const existing = await this.prisma.gROCase.findUnique({
      where: { id },
    })
    if (!existing) throw new NotFoundException('Case not found')

    const prev = Array.isArray(existing.actionLog) ? existing.actionLog : []
    const actionLog = [
      ...prev,
      {
        action: 'resolve',
        note,
        timestamp: new Date().toISOString(),
      },
    ]

    return this.prisma.gROCase.update({
      where: { id },
      data: {
        resolvedAt: new Date(),
        status: 'resolved',
        actionLog: actionLog as unknown as import('@prisma/client').Prisma.InputJsonValue[],
      },
    })
  }

  async escalateCase(
    id: string,
    data: {
      level: string
      ref?: string
    },
  ) {
    return this.prisma.gROCase.update({
      where: { id },
      data: {
        level: data.level as any,
        status: 'escalated',
        escalatedAt: new Date(),
        escalationRef: data.ref,
      },
    })
  }

  async closeCase(id: string) {
    return this.prisma.gROCase.update({
      where: { id },
      data: {
        status: 'closed',
      },
    })
  }

  async listOfficers(tenantKey: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    return this.prisma.complianceOfficer.findMany({
      where: { tenantId: tenant.id },
    })
  }

  async upsertOfficer(
    tenantKey: string,
    data: {
      role: string
      name: string
      email: string
      phone?: string
      indiaResident?: boolean
    },
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    return this.prisma.complianceOfficer.upsert({
      where: {
        tenantId_role: {
          tenantId: tenant.id,
          role: data.role,
        },
      },
      create: {
        tenantId: tenant.id,
        role: data.role,
        name: data.name,
        email: data.email,
        phone: data.phone,
        indiaResident: data.indiaResident ?? false,
      },
      update: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        indiaResident: data.indiaResident ?? false,
      },
    })
  }

  async deleteOfficer(id: string) {
    return this.prisma.complianceOfficer.delete({
      where: { id },
    })
  }

  async getClassification(contentId: string) {
    return this.prisma.contentClassification.findUnique({
      where: { contentId },
    })
  }

  async setClassification(
    tenantKey: string,
    data: {
      contentId: string
      tier: string
      rationale?: string
      assignedBy: string
    },
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    return this.prisma.contentClassification.upsert({
      where: { contentId: data.contentId },
      create: {
        tenantId: tenant.id,
        contentId: data.contentId,
        tier: data.tier as any,
        rationale: data.rationale,
        assignedBy: data.assignedBy,
      },
      update: {
        tier: data.tier as any,
        rationale: data.rationale,
        assignedBy: data.assignedBy,
      },
    })
  }

  async generateReport(tenantKey: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    const allCases = await this.prisma.gROCase.findMany({
      where: { tenantId: tenant.id },
    })

    const totalCases = allCases.length
    const resolvedCases = allCases.filter((c) => c.status === 'resolved').length
    const pendingCases = allCases.filter((c) => c.status === 'submitted' || c.status === 'acknowledged').length

    const now = new Date()
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    const fifteenDaysAgo = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000)

    const slaBreachedCases = allCases.filter((c) => {
      if (c.status === 'submitted' && c.createdAt < twentyFourHoursAgo) return true
      if (c.status === 'acknowledged' && c.acknowledgedAt && c.acknowledgedAt < fifteenDaysAgo) return true
      return false
    }).length

    const classified = await this.prisma.contentClassification.count({
      where: { tenantId: tenant.id },
    })

    const totalContent = await this.prisma.content.count({
      where: { tenantId: tenant.id },
    })

    const classifiedPercent = totalContent > 0 ? (classified / totalContent) * 100 : 0

    return {
      totalCases,
      resolvedCases,
      pendingCases,
      slaBreachedCases,
      classifiedPercent: Math.round(classifiedPercent * 100) / 100,
      generatedAt: new Date(),
    }
  }
}
