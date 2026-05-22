import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { configureApp } from './bootstrap/configure-app'
import { validateEnv } from './config/validate-env'
import { AppModule } from './app.module'

async function bootstrap() {
  validateEnv()
  const app = await NestFactory.create(AppModule, { cors: true })
  configureApp(app)
  await app.listen(process.env.PORT ? Number(process.env.PORT) : 4000)
}

bootstrap()

