import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common'
import * as bcrypt from 'bcrypt'
import { JwtService } from '@nestjs/jwt'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(params: { email: string; password: string; tenantKey: string }) {
    const email = params.email.trim().toLowerCase()
    if (!email || !params.password) throw new BadRequestException('Missing email or password')

    const tenant = await this.prisma.tenant.findUnique({ where: { key: params.tenantKey } })
    if (!tenant) throw new BadRequestException('Unknown tenant')
    if (tenant.disabled) throw new BadRequestException('Tenant is disabled')

    const existing = await this.prisma.user.findUnique({ where: { email } })
    if (existing) throw new BadRequestException('User already exists')

    const passwordHash = await bcrypt.hash(params.password, 12)
    const user = await this.prisma.user.create({ data: { email, passwordHash } })

    // default role: first tenant role or create admin role
    let role = await this.prisma.role.findFirst({ where: { tenantId: tenant.id }, orderBy: { createdAt: 'asc' } })
    if (!role) {
      role = await this.prisma.role.create({
        data: {
          tenantId: tenant.id,
          name: 'Admin',
          permissions: ['platform_admin', 'content_read', 'content_write', 'ops_read', 'ops_write'],
        },
      })
    }

    await this.prisma.membership.create({
      data: { tenantId: tenant.id, userId: user.id, roleId: role.id },
    })

    return this.issueToken({ userId: user.id, email: user.email, tenantKey: tenant.key })
  }

  async login(params: { email: string; password: string; tenantKey: string }) {
    const email = params.email.trim().toLowerCase()
    const user = await this.prisma.user.findUnique({ where: { email } })
    if (!user) throw new UnauthorizedException('Invalid credentials')
    const ok = await bcrypt.compare(params.password, user.passwordHash)
    if (!ok) throw new UnauthorizedException('Invalid credentials')

    const tenant = await this.prisma.tenant.findUnique({ where: { key: params.tenantKey } })
    if (!tenant) throw new UnauthorizedException('Invalid tenant')

    const membership = await this.prisma.membership.findUnique({
      where: { tenantId_userId: { tenantId: tenant.id, userId: user.id } },
      include: { role: true },
    })
    if (!membership) throw new UnauthorizedException('No access to tenant')

    if (tenant.disabled) {
      const perms = membership.role.permissions as string[]
      if (!perms.includes('platform_admin')) {
        throw new UnauthorizedException('Tenant is disabled')
      }
    }

    return this.issueToken({ userId: user.id, email: user.email, tenantKey: tenant.key })
  }

  issueToken(payload: { userId: string; email: string; tenantKey: string }) {
    const token = this.jwt.sign(payload)
    return { accessToken: token, user: { id: payload.userId, email: payload.email }, tenant: payload.tenantKey }
  }

  async getSession(jwt: { userId: string; email: string; tenantKey: string }) {
    const user = await this.prisma.user.findUnique({ where: { id: jwt.userId } })
    if (!user || user.email !== jwt.email) {
      throw new UnauthorizedException('Invalid session')
    }

    const tenant = await this.prisma.tenant.findUnique({ where: { key: jwt.tenantKey } })
    if (!tenant) throw new UnauthorizedException('Invalid session')

    const membership = await this.prisma.membership.findUnique({
      where: { tenantId_userId: { tenantId: tenant.id, userId: user.id } },
      include: { role: true },
    })
    if (!membership) throw new UnauthorizedException('Invalid session')

    const permissions = (membership.role.permissions as string[]) ?? []

    return {
      user: { id: user.id, email: user.email },
      tenant: tenant.key,
      tenantName: tenant.name,
      role: { id: membership.role.id, name: membership.role.name, permissions },
    }
  }
}

