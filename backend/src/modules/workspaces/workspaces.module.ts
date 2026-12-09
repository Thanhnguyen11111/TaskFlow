import { Module } from '@nestjs/common';
import { WorkspacesController } from './workspaces.controller';
import { WorkspacesService } from './workspaces.service';
import { WorkspaceInviteMailer } from './workspace-invite-mailer';
import { CollaborationModule } from '../collaboration/collaboration.module';

@Module({
  imports: [CollaborationModule],
  controllers: [WorkspacesController],
  providers: [WorkspacesService, WorkspaceInviteMailer],
})
export class WorkspacesModule {}
