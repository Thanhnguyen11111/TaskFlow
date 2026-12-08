import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export async function requireWorkspaceMember(db: Prisma.TransactionClient, userId: string, workspaceId: string) {
  const member = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    select: { id: true, role: true },
  });
  if (!member) throw new NotFoundException('Workspace not found');
  return member;
}

export async function requireWorkspaceOwner(db: Prisma.TransactionClient, userId: string, workspaceId: string) {
  const member = await requireWorkspaceMember(db, userId, workspaceId);
  if (member.role !== 'OWNER') throw new ForbiddenException('Only the workspace owner can do this');
}

export async function requireProjectMember(db: Prisma.TransactionClient, userId: string, projectId: string) {
  const project = await db.project.findFirst({
    where: { id: projectId, workspace: { members: { some: { userId } } } },
    select: { workspaceId: true },
  });
  if (!project) throw new NotFoundException('Project not found');
  return project;
}
