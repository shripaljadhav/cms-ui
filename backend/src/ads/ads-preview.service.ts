import { Injectable } from '@nestjs/common'
import { VASTClient } from '@dailymotion/vast-client'

@Injectable()
export class AdsPreviewService {
  private readonly vastClient = new VASTClient()

  /**
   * Fetches a VAST URL server-side (avoids browser CORS) and returns the first linear video/mp4 URL if any.
   */
  async resolveFirstLinearMp4(vastUrl: string): Promise<{ url: string | null; error?: string }> {
    const trimmed = vastUrl.trim()
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
      return { url: null, error: 'URL must start with http:// or https://' }
    }
    try {
      const parsed = await this.vastClient.get(trimmed, { maxWrapperDepth: 8, timeout: 15000 })
      const ads = parsed?.ads ?? []
      for (const ad of ads) {
        for (const creative of ad.creatives ?? []) {
          if ((creative as { type?: string }).type !== 'linear') continue
          const files = (creative as { mediaFiles?: Array<{ mimeType?: string; fileURL?: string }> }).mediaFiles ?? []
          const mp4 =
            files.find((m) => m.mimeType === 'video/mp4') ||
            files.find((m) => String(m?.mimeType ?? '').toLowerCase().includes('mp4'))
          if (mp4?.fileURL) return { url: String(mp4.fileURL) }
        }
      }
      return { url: null, error: 'No linear MP4 creative found in VAST' }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e)
      return { url: null, error: msg }
    }
  }
}
