import { Module } from '@nestjs/common';
import { TaskEmailWorker } from './task-email-worker';

@Module({ providers: [TaskEmailWorker] })
export class MailModule {}
