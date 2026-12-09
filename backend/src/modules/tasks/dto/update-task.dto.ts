import {
  IsArray,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsTimeZone,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { TaskPriority, TaskRecurrence, TaskStatus } from '@prisma/client';
import { TaskChecklistDto } from './task-checklist.dto';

export class UpdateTaskDto extends TaskChecklistDto {
  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Title cannot exceed 255 characters' })
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(TaskStatus, {
    message: 'Status must be one of: TODO, IN_PROGRESS, DONE',
  })
  status?: TaskStatus;

  @IsOptional()
  @IsEnum(TaskPriority, {
    message: 'Priority must be one of: LOW, MEDIUM, HIGH',
  })
  priority?: TaskPriority;

  @IsOptional()
  @IsISO8601({}, { message: 'Due date must be a valid ISO 8601 date string' })
  dueDate?: string | null;

  @IsOptional()
  @IsEnum(TaskRecurrence)
  recurrence?: TaskRecurrence | null;

  @IsOptional()
  @IsTimeZone()
  @MaxLength(100)
  recurrenceTimeZone?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tagIds?: string[];
}
