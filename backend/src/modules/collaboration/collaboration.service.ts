import { Injectable } from '@nestjs/common';
import { Prisma, WorkspaceAuditAction } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { serializableTransaction } from '../../prisma/serializable-transaction';
import { WorkspaceRealtime } from './workspace-realtime';
import { reviseDashboard } from '../dashboard/dashboard-revision';

interface AuditEntry {
  workspaceId: string;
  action: WorkspaceAuditAction;
  subjectId?: string;
  subject: string;
  details?: Prisma.InputJsonValue;
}

interface ChangedTask {
  id: string;
  title: string;
  projectId: string | null;
  project?: { workspaceId: string } | null;
}

export class CollaborationChange {
  private readonly workspaces = new Map<string, boolean>();
  private readonly tasks = new Map<string | null, { workspaceId?: string; ids: Set<string> }>();
  private revoked?: { workspaceId: string; userId: string };
  private dashboardChanged = false;

  constructor(readonly db: Prisma.TransactionClient, private readonly actorId: string) {}

  async audit(entry: AuditEntry) {
    await this.db.workspaceAuditEntry.create({ data: { ...entry, actorId: this.actorId } });
    const projectMetadataChanged = ['MEMBER_JOINED', 'MEMBER_REMOVED', 'TAG_CREATED'].includes(entry.action);
    this.workspaces.set(entry.workspaceId, this.workspaces.get(entry.workspaceId) === true || projectMetadataChanged);
  }

  async task(task: ChangedTask, action: WorkspaceAuditAction, details?: Prisma.InputJsonValue) {
    const workspaceId = task.project?.workspaceId;
    if (workspaceId) {
      await this.audit({ workspaceId, action, subjectId: task.id, subject: task.title, details });
    }
    if (task.projectId && !workspaceId) return;
    if (task.projectId === null && (action === 'TASK_CREATED' || action === 'TASK_UPDATED' || action === 'TASK_DELETED')) {
      this.dashboardChanged = true;
    }
    const group = this.tasks.get(task.projectId) ?? { workspaceId, ids: new Set<string>() };
    group.ids.add(task.id);
    this.tasks.set(task.projectId, group);
  }

  revokeMember(workspaceId: string, userId: string) {
    this.revoked = { workspaceId, userId };
  }

  async reviseDashboard() {
    if (this.dashboardChanged) await reviseDashboard(this.db, this.actorId);
  }

  publish(realtime: WorkspaceRealtime) {
    if (this.revoked) realtime.revoke(this.revoked.workspaceId, this.revoked.userId);
    for (const [workspaceId, projectMetadataChanged] of this.workspaces) {
      realtime.publishWorkspace(workspaceId, projectMetadataChanged);
    }
    for (const [projectId, { workspaceId, ids }] of this.tasks) {
      realtime.publishTasks(this.actorId, workspaceId, projectId, [...ids]);
    }
  }
}

@Injectable()
export class CollaborationService {
  constructor(private readonly prisma: PrismaService, private readonly realtime: WorkspaceRealtime) {}

  async mutate<T>(actorId: string, work: (change: CollaborationChange) => Promise<T>) {
    const { result, change } = await serializableTransaction(this.prisma, async (db) => {
      const change = new CollaborationChange(db, actorId);
      const result = await work(change);
      await change.reviseDashboard();
      return { result, change };
    });
    change.publish(this.realtime);
    return result;
  }
}
