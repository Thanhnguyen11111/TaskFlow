import {
  IsArray,
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsTimeZone,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { TaskPriority, TaskRecurrence, TaskStatus } from '@prisma/client';
import { TaskChecklistDto } from './task-checklist.dto';

export class CreateTaskDto extends TaskChecklistDto {
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @IsString()
  @IsNotEmpty({ message: 'Task title is required' })
  @MaxLength(255, { message: 'Title cannot exceed 255 characters' })
  title!: string;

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
  dueDate?: string;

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
