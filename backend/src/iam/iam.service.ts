import { Injectable, NotFoundException, ConflictException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class IamService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(key: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  async listUsers(tenantKey: string) {
    const t = await this.tenant(tenantKey)
    return this.prisma.membership.findMany({
      where: { tenantId: t.id },
      include: { user: { select: { id: true, email: true, name: true, status: true, createdAt: true } }, role: true },
      orderBy: { createdAt: 'desc' },
    })
  }

  async inviteUser(tenantKey: string, email: string, roleId: string) {
    const t = await this.tenant(tenantKey)
    const existing = await this.prisma.user.findUnique({ where: { email } })
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    if (existing) {
      // user exists, add membership
      const mem = await this.prisma.membership.upsert({
        where: { tenantId_userId: { tenantId: t.id, userId: existing.id } },
        create: { tenantId: t.id, userId: existing.id, roleId },
        update: { roleId },
      })
      return { type: 'membership_created', membershipId: mem.id }
    }
    const invite = await this.prisma.userInvite.upsert({
      where: { tenantId_email: { tenantId: t.id, email } },
      create: { tenantId: t.id, email, roleId, expiresAt },
      update: { roleId, expiresAt, accepted: false },
    })
    return { type: 'invite_created', token: invite.token, email }
  }

  async updateUser(tenantKey: string, userId: string, patch: { status?: string; roleId?: string }) {
    const t = await this.tenant(tenantKey)
    if (patch.roleId) {
      await this.prisma.membership.update({ where: { tenantId_userId: { tenantId: t.id, userId } }, data: { roleId: patch.roleId } })
    }
    if (patch.status) {
      await this.prisma.user.update({ where: { id: userId }, data: { status: patch.status } })
    }
    return { ok: true }
  }

  async deactivateUser(tenantKey: string, userId: string) {
    await this.tenant(tenantKey)
    await this.prisma.user.update({ where: { id: userId }, data: { status: 'suspended' } })
    return { ok: true }
  }

  async listRoles(tenantKey: string) {
    const t = await this.tenant(tenantKey)
    return this.prisma.role.findMany({ where: { tenantId: t.id }, orderBy: { name: 'asc' } })
  }

  async createRole(tenantKey: string, name: string, permissions: string[]) {
    const t = await this.tenant(tenantKey)
    return this.prisma.role.create({ data: { tenantId: t.id, name, permissions: permissions as any } })
  }

  async updateRole(tenantKey: string, id: string, patch: { name?: string; permissions?: string[] }) {
    return this.prisma.role.update({ where: { id }, data: patch as any })
  }

  async deleteRole(tenantKey: string, id: string) {
    const inUse = await this.prisma.membership.findFirst({ where: { roleId: id } })
    if (inUse) throw new ConflictException('Role is assigned to users; remove memberships first')
    await this.prisma.role.delete({ where: { id } })
    return { ok: true }
  }
}
