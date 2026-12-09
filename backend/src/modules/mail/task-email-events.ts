import { Prisma, TaskStatus } from '@prisma/client';
import { createHash } from 'node:crypto';

export const DEADLINE_NOTICE_MS = 24 * 60 * 60 * 1000;

interface TaskForDeadline {
  id: string;
  userId: string;
  projectId: string | null;
  status: TaskStatus;
  dueDate: Date | null;
  assignee?: { user: { id: string } } | null;
}

export function deadlineEmail(task: TaskForDeadline, now = new Date()) {
  const recipientId = task.projectId ? task.assignee?.user.id : task.userId;
  if (!recipientId || task.status === 'DONE' || !task.dueDate || task.dueDate <= now) return;
  const deadline = task.dueDate;
  const deadlineKey = createHash('sha256')
    .update(`${task.id}:${recipientId}:${deadline.toISOString()}`).digest('hex');

  return {
    kind: 'DEADLINE' as const, taskId: task.id, recipientId, deadline, deadlineKey,
    runAt: new Date(Math.max(now.getTime(), deadline.getTime() - DEADLINE_NOTICE_MS)),
  };
}

export async function scheduleDeadlineEmail(db: Prisma.TransactionClient, task: TaskForDeadline) {
  const email = deadlineEmail(task);
  if (!email) return;
  await db.taskEmail.upsert({ where: { deadlineKey: email.deadlineKey }, create: email, update: {} });
}
