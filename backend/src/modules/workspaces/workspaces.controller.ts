import { Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { CreateTagDto } from '../tags/dto/create-tag.dto';
import { CreateProjectDto, CreateWorkspaceDto, InviteMemberDto, JoinWorkspaceDto } from './workspace.dto';
import { WorkspacesService } from './workspaces.service';

@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.workspaces.list(userId);
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body() body: CreateWorkspaceDto) {
    return this.workspaces.create(userId, body.name);
  }

  @Post('join')
  join(@CurrentUser() user: CurrentUserData, @Body() body: JoinWorkspaceDto) {
    return this.workspaces.join(user.id, user.email, body.code);
  }

  @Get(':id')
  get(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.workspaces.get(userId, id);
  }

  @Get(':id/audit')
  @Header('Cache-Control', 'private, no-store')
  listAudit(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('cursor', new ParseUUIDPipe({ optional: true })) cursor?: string,
  ) {
    return this.workspaces.listAudit(userId, id, cursor);
  }

  @Post(':id/projects')
  createProject(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() body: CreateProjectDto) {
    return this.workspaces.createProject(userId, id, body);
  }

  @Get(':id/tags')
  @Header('Cache-Control', 'private, no-store')
  listTags(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.workspaces.listTags(userId, id);
  }

  @Post(':id/tags')
  createTag(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() body: CreateTagDto) {
    return this.workspaces.createTag(userId, id, body);
  }

  @Get(':id/projects/:projectId')
  getProject(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.workspaces.getProject(userId, id, projectId);
  }

  @Get(':id/projects/:projectId/progress')
  @Header('Cache-Control', 'private, no-store')
  projectProgress(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.workspaces.getProjectProgress(userId, id, projectId);
  }

  @Post(':id/invitations')
  invite(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() body: InviteMemberDto) {
    return this.workspaces.invite(userId, id, body.email);
  }

  @Delete(':id/members/:memberId')
  removeMember(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string, @Param('memberId', ParseUUIDPipe) memberId: string) {
    return this.workspaces.removeMember(userId, id, memberId);
  }
}
