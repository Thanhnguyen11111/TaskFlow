import { Prisma } from '@prisma/client';

export async function notifyAssignee(
  db: Prisma.TransactionClient,
  taskId: string,
  recipientId: string | undefined,
  actorId: string | null,
) {
  if (!recipientId || recipientId === actorId) return;
  await db.notification.create({ data: { taskId, recipientId, actorId, kind: 'ASSIGNMENT' } });
  await db.taskEmail.create({ data: { taskId, recipientId, kind: 'ASSIGNMENT' } });
}

export async function notifyCommentParticipants(
  db: Prisma.TransactionClient,
  task: { id: string; userId: string; projectId: string; assigneeId: string | null },
  authorId: string,
) {
  const project = await db.project.findUniqueOrThrow({ where: { id: task.projectId }, select: { workspaceId: true } });
  const commenters = await db.taskActivity.findMany({
    where: { taskId: task.id, kind: 'NOTE', authorId: { not: null } },
    distinct: ['authorId'],
    select: { authorId: true },
  });
  const participants = [task.userId, ...commenters.flatMap((entry) => entry.authorId ? [entry.authorId] : [])];
  const recipients = await db.workspaceMember.findMany({
    where: {
      workspaceId: project.workspaceId,
      userId: { not: authorId },
      OR: [
        { userId: { in: participants } },
        ...(task.assigneeId ? [{ id: task.assigneeId }] : []),
      ],
    },
    select: { userId: true },
  });
  if (recipients.length) {
    await db.notification.createMany({
      data: recipients.map(({ userId: recipientId }) => ({ recipientId, taskId: task.id, actorId: authorId, kind: 'COMMENT' })),
    });
  }
}
