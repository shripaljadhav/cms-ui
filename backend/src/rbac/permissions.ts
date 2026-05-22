import { SetMetadata } from '@nestjs/common'

export const PERMISSIONS_KEY = 'permissions'
export type PermissionKey =
  | 'content_read'
  | 'content_write'
  | 'pipeline_read'
  | 'pipeline_write'
  | 'distribution_read'
  | 'distribution_write'
  | 'monetization_read'
  | 'monetization_write'
  | 'ops_read'
  | 'ops_write'
  | 'platform_admin'

export const RequirePermissions = (...perms: PermissionKey[]) => SetMetadata(PERMISSIONS_KEY, perms)

