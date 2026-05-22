/** Upload size caps aligned with server configuration */

export const UPLOAD_MAX_IMAGE_BYTES = 25 * 1024 * 1024
export const UPLOAD_MAX_SOURCE_VIDEO_BYTES = 5 * 1024 * 1024 * 1024

export function formatUploadLimit(bytes) {
  if (bytes >= 1024 ** 3) {
    const gb = bytes / 1024 ** 3
    return Number.isInteger(gb) ? `${gb} GB` : `${gb.toFixed(0)} GB`
  }
  const mb = Math.round(bytes / 1024 ** 2)
  return `${mb} MB`
}

export const UPLOAD_IMAGE_LIMIT_LABEL = formatUploadLimit(UPLOAD_MAX_IMAGE_BYTES)
export const UPLOAD_SOURCE_VIDEO_LIMIT_LABEL = formatUploadLimit(UPLOAD_MAX_SOURCE_VIDEO_BYTES)
