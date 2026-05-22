import { GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { createS3Client } from './s3.client'

/** Short-lived HTTPS URL for browser <img> / <video> (MinIO or AWS S3). */
export async function getPresignedGetUrl(objectKey: string, expiresInSeconds = 3600): Promise<string> {
  const bucket = process.env.S3_BUCKET ?? 'ottcms'
  const client = createS3Client()
  const cmd = new GetObjectCommand({ Bucket: bucket, Key: objectKey })
  return getSignedUrl(client, cmd, { expiresIn: expiresInSeconds })
}
