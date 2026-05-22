import { type INestApplication } from '@nestjs/common'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import type { NextFunction, Request, Response } from 'express'
import helmet from 'helmet'
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter'
import { CorrelationIdMiddleware } from '../common/middleware/correlation-id.middleware'

const correlationId = new CorrelationIdMiddleware()

/**
 * Shared HTTP stack configuration for `main` and integration tests.
 */
export function configureApp(app: INestApplication): void {
  app.use((req: Request, res: Response, next: NextFunction) =>
    correlationId.use(req, res, next),
  )

  app.use(
    helmet({
      // API + Swagger UI; tighten at edge (API gateway) if serving other HTML
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  )

  app.useGlobalFilters(new AllExceptionsFilter())

  const enableSwagger =
    process.env.NODE_ENV !== 'production' || process.env.SWAGGER_ENABLED === '1'
  if (enableSwagger) {
    const config = new DocumentBuilder()
      .setTitle('OTT CMS Control Plane API')
      .setDescription('Multi-tenant OTT CMS REST API (SRS-aligned control plane).')
      .setVersion('1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', in: 'header' },
        'access-token',
      )
      .addApiKey({ type: 'apiKey', name: 'x-tenant-key', in: 'header' }, 'tenant-key')
      .build()
    const document = SwaggerModule.createDocument(app, config)
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    })
  }
}
