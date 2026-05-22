import { z } from 'zod'

const baseSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  SWAGGER_ENABLED: z.enum(['0', '1']).optional(),
})

const productionSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required in production'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters in production'),
})

/**
 * Validates environment at process start. Production requires strong secrets and DB URL.
 */
export function validateEnv(): void {
  const base = baseSchema.safeParse(process.env)
  if (!base.success) {
    console.error('[env] Invalid base configuration:', base.error.flatten().fieldErrors)
    process.exit(1)
  }

  if (base.data.NODE_ENV === 'production') {
    const prod = productionSchema.safeParse(process.env)
    if (!prod.success) {
      console.error('[env] Production requirements not met:', prod.error.flatten().fieldErrors)
      process.exit(1)
    }
  }
}
