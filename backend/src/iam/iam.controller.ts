import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { z } from 'zod'
import { IamService } from './iam.service'
import { RequirePermissions } from '../rbac/permissions'

const InviteDto = z.object({ email: z.string().email(), roleId: z.string().min(1) })
const UpdateUserDto = z.object({ status: z.string().optional(), roleId: z.string().optional() })
const CreateRoleDto = z.object({ name: z.string().min(1), permissions: z.array(z.string()) })
const UpdateRoleDto = z.object({ name: z.string().optional(), permissions: z.array(z.string()).optional() })

@Controller('/api/iam')
export class IamController {
  constructor(private readonly iam: IamService) {}

  @RequirePermissions('ops_read')
  @Get('users')
  listUsers(@Query('tenant') tenant = 'demo') {
    return this.iam.listUsers(tenant)
  }

  @RequirePermissions('ops_write')
  @Post('users/invite')
  invite(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = InviteDto.parse(body)
    return this.iam.inviteUser(tenant, dto.email, dto.roleId)
  }

  @RequirePermissions('ops_write')
  @Patch('users/:id')
  updateUser(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = UpdateUserDto.parse(body)
    return this.iam.updateUser(tenant, id, dto)
  }

  @RequirePermissions('ops_write')
  @Delete('users/:id')
  deactivate(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.iam.deactivateUser(tenant, id)
  }

  @RequirePermissions('ops_read')
  @Get('roles')
  listRoles(@Query('tenant') tenant = 'demo') {
    return this.iam.listRoles(tenant)
  }

  @RequirePermissions('ops_write')
  @Post('roles')
  createRole(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = CreateRoleDto.parse(body)
    return this.iam.createRole(tenant, dto.name, dto.permissions)
  }

  @RequirePermissions('ops_write')
  @Patch('roles/:id')
  updateRole(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = UpdateRoleDto.parse(body)
    return this.iam.updateRole(tenant, id, dto)
  }

  @RequirePermissions('ops_write')
  @Delete('roles/:id')
  deleteRole(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.iam.deleteRole(tenant, id)
  }
}
