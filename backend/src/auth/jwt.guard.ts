import { ExecutionContext, Injectable } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import type { Request } from 'express'
import { IS_PUBLIC_KEY } from './public.decorator'

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    const isPublic =
      Reflect.getMetadata(IS_PUBLIC_KEY, context.getHandler()) ??
      Reflect.getMetadata(IS_PUBLIC_KEY, context.getClass())
    if (isPublic) return true

    const req = context.switchToHttp().getRequest<Request>()
    const path = req.path ?? req.url.split('?')[0] ?? ''
    if (path.startsWith('/api/docs')) return true

    return super.canActivate(context)
  }
}

