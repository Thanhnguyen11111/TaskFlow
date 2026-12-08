import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class CreateWorkspaceDto {
  @IsString()
  @Matches(/\S/, { message: 'Name is required' })
  @MaxLength(100)
  name!: string;
}

export class CreateProjectDto extends CreateWorkspaceDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class InviteMemberDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class JoinWorkspaceDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/, { message: 'Enter a valid invite code' })
  code!: string;
}
