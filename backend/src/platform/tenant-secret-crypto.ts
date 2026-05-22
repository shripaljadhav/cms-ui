import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto'

const ALGO = 'aes-256-gcm'
const IV_LEN = 16
const AUTH_TAG_LEN = 16

function deriveKey(): Buffer {
  const raw = process.env.TENANT_SECRETS_ENCRYPTION_KEY?.trim() || process.env.JWT_SECRET || 'dev-secret-change-me'
  return scryptSync(raw, 'ott-cms-tenant-secrets-v1', 32)
}

/** Encrypt for persistence; output is base64(iv || tag || ciphertext). */
export function encryptTenantSecret(plain: string): string {
  const key = deriveKey()
  const iv = randomBytes(IV_LEN)
  const cipher = createCipheriv(ALGO, key, iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, tag, enc]).toString('base64')
}

export function decryptTenantSecret(payload: string): string {
  const buf = Buffer.from(payload, 'base64')
  if (buf.length < IV_LEN + AUTH_TAG_LEN + 1) throw new Error('Invalid secret payload')
  const iv = buf.subarray(0, IV_LEN)
  const tag = buf.subarray(IV_LEN, IV_LEN + AUTH_TAG_LEN)
  const enc = buf.subarray(IV_LEN + AUTH_TAG_LEN)
  const key = deriveKey()
  const decipher = createDecipheriv(ALGO, key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8')
}
