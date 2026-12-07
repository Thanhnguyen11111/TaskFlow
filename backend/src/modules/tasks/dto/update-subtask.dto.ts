import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateSubtaskDto {
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Subtask title cannot exceed 255 characters' })
  title?: string;

  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;
}
