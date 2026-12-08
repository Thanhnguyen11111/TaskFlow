import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdateTagDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'Tag name cannot be empty' })
  @MaxLength(50, { message: 'Tag name cannot exceed 50 characters' })
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'Color must be a valid hex code (e.g. #6366f1)',
  })
  color?: string;
}
