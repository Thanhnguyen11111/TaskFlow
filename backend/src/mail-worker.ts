import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { MailModule } from './modules/mail/mail.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({ imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, MailModule] })
class EmailWorkerModule {}

async function start() {
  process.env.TASKFLOW_PROCESS = 'mail-worker';
  const app = await NestFactory.createApplicationContext(EmailWorkerModule);
  app.enableShutdownHooks();
}

void start();
