import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common'
import { z } from 'zod'
import { QaService } from './qa.service'
import { RequirePermissions } from '../rbac/permissions'

const StepDto = z.object({
  step: z.number(),
  action: z.string(),
  expected: z.string(),
  actual: z.string().optional(),
})

const PatchCaseDto = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  preconditions: z.string().optional(),
  steps: z.array(StepDto).optional(),
  expectedResult: z.string().optional(),
  actualResult: z.string().optional(),
  status: z
    .enum(['not_run', 'passed', 'failed', 'skipped', 'blocked', 'manual_pass', 'manual_fail'])
    .optional(),
  correctionNotes: z.string().optional(),
  module: z.string().optional(),
  priority: z.string().optional(),
  automationSpec: z.string().optional(),
})

const CreateCaseDto = z.object({
  id: z.string().min(3),
  name: z.string().min(1),
  description: z.string().optional().default(''),
  preconditions: z.string().optional().default(''),
  module: z.string().optional().default('Manual'),
  priority: z.string().optional().default('P2'),
  route: z.string().optional().default(''),
  automationSpec: z.string().optional().default(''),
  steps: z.array(StepDto).optional(),
  expectedResult: z.string().min(1),
  actualResult: z.string().optional().default(''),
  status: z
    .enum(['not_run', 'passed', 'failed', 'skipped', 'blocked', 'manual_pass', 'manual_fail'])
    .optional()
    .default('not_run'),
})

const UploadDto = z.object({
  csv: z.string().min(1),
})

const RunDto = z.object({
  suite: z.enum(['all', 'smoke']).optional().default('all'),
  testIds: z.array(z.string()).optional(),
})

@Controller('/api/qa')
export class QaController {
  constructor(private readonly qa: QaService) {}

  @RequirePermissions('ops_read')
  @Get('/catalog')
  getCatalog() {
    return this.qa.getCatalog()
  }

  @RequirePermissions('ops_read')
  @Get('/csv-template')
  getCsvTemplate() {
    return { csv: this.qa.getCsvTemplate() }
  }

  @RequirePermissions('ops_read')
  @Get('/runs/latest')
  getLatestRun() {
    return this.qa.getLatestRun()
  }

  @RequirePermissions('ops_write')
  @Post('/test-cases')
  createCase(@Body() body: unknown) {
    const dto = CreateCaseDto.parse(body)
    return this.qa.createTestCase(dto)
  }

  @RequirePermissions('ops_write')
  @Post('/test-cases/upload')
  uploadCases(@Body() body: unknown) {
    const dto = UploadDto.parse(body)
    return this.qa.uploadTestCasesCsv(dto.csv)
  }

  @RequirePermissions('ops_write')
  @Delete('/test-cases/:id')
  deleteCase(@Param('id') id: string) {
    return this.qa.deleteTestCase(id)
  }

  @RequirePermissions('ops_write')
  @Post('/runs')
  async runTests(@Body() body: unknown) {
    const dto = RunDto.parse(body ?? {})
    return this.qa.executeRun({ suite: dto.suite, testIds: dto.testIds })
  }

  @RequirePermissions('ops_write')
  @Post('/test-cases/:id/run')
  async runOne(@Param('id') id: string) {
    return this.qa.executeTestCase(id)
  }

  @RequirePermissions('ops_write')
  @Patch('/test-cases/:id')
  async patchCase(@Param('id') id: string, @Body() body: unknown) {
    const dto = PatchCaseDto.parse(body)
    return this.qa.patchTestCase(id, dto)
  }
}
