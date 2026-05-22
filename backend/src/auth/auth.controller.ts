import { Body, Controller, Get, Post, Req } from '@nestjs/common'
import { z } from 'zod'
import type { Request } from 'express'
import { AuthService } from './auth.service'
import { Public } from './public.decorator'

type AuthedRequest = Request & {
  user: { userId: string; email: string; tenantKey: string }
}

const AuthDto = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  tenantKey: z.string().min(1).default('demo'),
})

@Controller('/api/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('/register')
  async register(@Body() body: unknown) {
    const dto = AuthDto.parse(body)
    return this.auth.register(dto)
  }

  @Public()
  @Post('/login')
  async login(@Body() body: unknown) {
    const dto = AuthDto.parse(body)
    return this.auth.login(dto)
  }

  @Get('/me')
  async me(@Req() req: AuthedRequest) {
    return this.auth.getSession(req.user)
  }
}

