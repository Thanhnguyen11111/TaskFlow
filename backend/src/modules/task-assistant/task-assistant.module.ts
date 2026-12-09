import { Module } from '@nestjs/common';
import { TaskAssistantController } from './task-assistant.controller';
import { TaskAssistantService } from './task-assistant.service';

@Module({ controllers: [TaskAssistantController], providers: [TaskAssistantService] })
export class TaskAssistantModule {}
