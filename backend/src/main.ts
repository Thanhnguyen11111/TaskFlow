import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { WorkspaceRealtime } from './modules/collaboration/workspace-realtime';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT') || 5000;
  const vercel = configService.get('VERCEL') === '1';
  if (vercel && configService.get('VERCEL_ENV') !== 'development') {
    const accessSecret = configService.get<string>('JWT_SECRET');
    const refreshSecret = configService.get<string>('JWT_REFRESH_SECRET');
    if (!accessSecret || !refreshSecret || accessSecret.length < 32 || refreshSecret.length < 32
      || accessSecret === refreshSecret || accessSecret === 'taskflow_super_secret_jwt_key_2026_dev') {
      throw new Error('Configure separate JWT_SECRET and JWT_REFRESH_SECRET values of at least 32 characters on Vercel.');
    }
  }
  const corsOrigins = [configService.get<string>('CORS_ORIGIN') || 'http://localhost:3000'];
  if (vercel) {
    for (const key of ['VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL']) {
      const host = configService.get<string>(key);
      if (host) corsOrigins.push(`https://${host}`);
    }
  }
  app.get(WorkspaceRealtime).attach(app.getHttpServer(), corsOrigins);

  app.use(cookieParser());

  app.setGlobalPrefix('api');

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('TaskFlow API')
    .setDescription(
      'REST API documentation for TaskFlow (Auth with Refresh Token Rotation, Tasks, Subtasks, Tags & Dashboard)',
    )
    .setVersion('1.0.0')
    .addCookieAuth('access_token')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(port);
  console.log(`TaskFlow Backend running on: http://localhost:${port}/api`);
  console.log(`Swagger Docs available at: http://localhost:${port}/api/docs`);
}

bootstrap();
