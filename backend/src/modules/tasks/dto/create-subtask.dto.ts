import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateSubtaskDto {
  @IsString()
  @IsNotEmpty({ message: 'Subtask title is required' })
  @MaxLength(255, { message: 'Subtask title cannot exceed 255 characters' })
  title: string;
}
