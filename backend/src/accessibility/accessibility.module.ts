import { Module } from '@nestjs/common'
import { AccessibilityService } from './accessibility.service'
import { AccessibilityController } from './accessibility.controller'
import { PrismaService } from '../prisma/prisma.service'

@Module({
  providers: [AccessibilityService, PrismaService],
  controllers: [AccessibilityController],
})
export class AccessibilityModule {}
