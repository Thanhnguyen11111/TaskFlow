import { Prisma } from '@prisma/client';

export function projectTaskAccess(userId: string): Prisma.TaskWhereInput {
  return { project: { workspace: { members: { some: { userId } } } } };
}

export function taskAccess(userId: string): Prisma.TaskWhereInput {
  return { OR: [{ userId, projectId: null }, projectTaskAccess(userId)] };
}

export function deadlineTaskAccess(userId: string): Prisma.TaskWhereInput {
  return {
    status: { not: 'DONE' },
    OR: [{ userId, projectId: null }, { ...projectTaskAccess(userId), assignee: { userId } }],
  };
}
