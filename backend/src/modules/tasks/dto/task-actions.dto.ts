import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { TaskStatus } from '@prisma/client';

export class BulkTasksDto {
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  ids!: string[];
}

export class BulkTaskStatusDto extends BulkTasksDto {
  @IsEnum(TaskStatus)
  status!: TaskStatus;
}

export class AddTaskNoteDto {
  @IsString()
  @Matches(/\S/, { message: 'Note cannot be empty' })
  @MaxLength(2000)
  message!: string;
}
