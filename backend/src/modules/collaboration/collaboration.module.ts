import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CollaborationService } from './collaboration.service';
import { WorkspaceRealtime } from './workspace-realtime';

@Module({
  imports: [AuthModule],
  providers: [CollaborationService, WorkspaceRealtime],
  exports: [CollaborationService, WorkspaceRealtime],
})
export class CollaborationModule {}
