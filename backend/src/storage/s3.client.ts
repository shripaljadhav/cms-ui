import { S3Client } from '@aws-sdk/client-s3'

export function createS3Client() {
  const endpoint = process.env.S3_ENDPOINT
  const region = process.env.S3_REGION ?? 'us-east-1'
  const accessKeyId = process.env.S3_ACCESS_KEY_ID ?? ''
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY ?? ''

  return new S3Client({
    region,
    endpoint,
    forcePathStyle: true, // MinIO compatibility
    credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
  })
}

