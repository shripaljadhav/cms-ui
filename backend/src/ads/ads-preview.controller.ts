import { BadRequestException, Controller, Get, Query } from '@nestjs/common'
import { RequirePermissions } from '../rbac/permissions'
import { AdsPreviewService } from './ads-preview.service'

@Controller('/api/ads')
export class AdsPreviewController {
  constructor(private readonly adsPreview: AdsPreviewService) {}

  /**
   * CMS preview helper: resolve a VAST tag to a direct MP4 the browser can play (linear creatives only).
   */
  @RequirePermissions('content_read')
  @Get('preview/resolve-mp4')
  async resolveMp4(@Query('url') url?: string) {
    if (!url?.trim()) throw new BadRequestException('Query "url" is required')
    return this.adsPreview.resolveFirstLinearMp4(url)
  }
}
