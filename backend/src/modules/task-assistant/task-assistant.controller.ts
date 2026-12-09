import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { IsOptional, IsString, IsTimeZone, Matches, MaxLength } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TaskAssistantService } from './task-assistant.service';

class SuggestTaskDto {
  @IsString()
  @Matches(/\S/, { message: 'A task title is required' })
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(6000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsTimeZone()
  timeZone?: string;
}

@Controller('task-assistant')
export class TaskAssistantController {
  constructor(private readonly assistant: TaskAssistantService) {}

  @Post('suggest')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  suggest(@CurrentUser('id') userId: string, @Body() dto: SuggestTaskDto) {
    return this.assistant.suggest(userId, dto.title, dto.description, dto.timeZone);
  }
}
