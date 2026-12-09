import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { serializableTransaction } from '../../prisma/serializable-transaction';
import { CreateTagDto } from '../tags/dto/create-tag.dto';
import { CreateProjectDto } from './workspace.dto';
import { WorkspaceInviteMailer } from './workspace-invite-mailer';
import { requireWorkspaceMember, requireWorkspaceOwner } from './workspace-access';

const memberSelect = {
  id: true,
  role: true,
  user: { select: { id: true, name: true, email: true } },
} satisfies Prisma.WorkspaceMemberSelect;

function hashCode(code: string) {
  return createHash('sha256').update(code).digest('hex');
}

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService, private readonly inviteMailer: WorkspaceInviteMailer) {}

  async list(userId: string) {
    const memberships = await this.prisma.workspaceMember.findMany({
      where: { userId },
      orderBy: { workspace: { name: 'asc' } },
      select: {
        role: true,
        workspace: {
          select: { id: true, name: true, _count: { select: { members: true, projects: true } } },
        },
      },
    });
    return memberships.map(({ workspace, role }) => ({ ...workspace, role }));
  }

  create(userId: string, name: string) {
    return this.prisma.workspace.create({
      data: { name: name.trim(), members: { create: { userId, role: 'OWNER' } } },
      select: { id: true, name: true },
    });
  }

  async get(userId: string, id: string) {
    const workspace = await this.prisma.workspace.findFirst({
      where: { id, members: { some: { userId } } },
      select: {
        id: true,
        name: true,
        projects: {
          orderBy: { name: 'asc' },
          select: { id: true, name: true, description: true, _count: { select: { tasks: true } } },
        },
        members: { orderBy: { createdAt: 'asc' }, select: memberSelect },
      },
    });
    if (!workspace) throw new NotFoundException('Workspace not found');
    const role = workspace.members.find((member) => member.user.id === userId)!.role;
    return { ...workspace, role };
  }

  async createProject(userId: string, workspaceId: string, dto: CreateProjectDto) {
    try {
      return await this.prisma.$transaction(async (db) => {
        await requireWorkspaceOwner(db, userId, workspaceId);
        return db.project.create({
          data: {
            workspaceId,
            name: dto.name.trim(),
            description: dto.description?.trim() || null,
          },
          select: { id: true, name: true, description: true },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A project with this name already exists in this workspace');
      }
      throw error;
    }
  }

  async getProject(userId: string, workspaceId: string, id: string) {
    const project = await this.prisma.project.findFirst({
      where: { id, workspaceId, workspace: { members: { some: { userId } } } },
      select: {
        id: true, name: true, description: true,
        workspace: {
          select: { id: true, name: true, members: { orderBy: { createdAt: 'asc' }, select: memberSelect } },
        },
      },
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async listTags(userId: string, workspaceId: string) {
    await requireWorkspaceMember(this.prisma, userId, workspaceId);
    return this.prisma.workspaceTag.findMany({
      where: { workspaceId, workspace: { members: { some: { userId } } } },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async createTag(userId: string, workspaceId: string, dto: CreateTagDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Tag name is required');
    const inputColor = dto.color ?? '#6366f1';
    const color = inputColor.length === 4
      ? '#' + inputColor.slice(1).replace(/./g, (digit) => digit.repeat(2))
      : inputColor;

    try {
      return await serializableTransaction(this.prisma, async (db) => {
        await requireWorkspaceMember(db, userId, workspaceId);
        return db.workspaceTag.create({ data: { name, color, workspaceId } });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A tag with this name already exists in this workspace');
      }
      throw error;
    }
  }

  async getProjectProgress(userId: string, workspaceId: string, projectId: string) {
    return this.prisma.$transaction(async (db) => {
      const project = await db.project.findFirst({
        where: { id: projectId, workspaceId, workspace: { members: { some: { userId } } } },
        select: {
          workspace: { select: {
            members: {
              orderBy: [{ user: { name: 'asc' } }, { id: 'asc' }],
              select: { id: true, user: { select: { name: true } } },
            },
          } },
        },
      });
      if (!project) throw new NotFoundException('Project not found');

      const groups = await db.task.groupBy({
        by: ['assigneeId', 'status'],
        where: { projectId },
        _count: { _all: true },
      });
      const emptyCounts = () => ({ TODO: 0, IN_PROGRESS: 0, DONE: 0 });
      const byMember = new Map<string | null, ReturnType<typeof emptyCounts>>();
      for (const group of groups) {
        const counts = byMember.get(group.assigneeId) ?? emptyCounts();
        counts[group.status] = group._count._all;
        byMember.set(group.assigneeId, counts);
      }
      const summarize = (counts = emptyCounts()) => {
        const total = counts.TODO + counts.IN_PROGRESS + counts.DONE;
        return {
          todo: counts.TODO, inProgress: counts.IN_PROGRESS, done: counts.DONE, total,
          completionRate: total ? Math.round(counts.DONE * 100 / total) : 0,
        };
      };
      return {
        members: project.workspace.members.map((member) => ({
          id: member.id, name: member.user.name, ...summarize(byMember.get(member.id)),
        })),
        unassigned: summarize(byMember.get(null)),
      };
    });
  }

  async invite(userId: string, workspaceId: string, emailAddress: string) {
    const email = emailAddress.trim().toLowerCase();
    const code = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 86_400_000);
    const workspaceName = await this.prisma.$transaction(async (db) => {
      await requireWorkspaceOwner(db, userId, workspaceId);
      const existing = await db.workspaceMember.findFirst({ where: { workspaceId, user: { email } } });
      if (existing) throw new ConflictException('This account is already a workspace member');
      const workspace = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { name: true } });
      const tokenHash = hashCode(code);
      await db.workspaceInvite.upsert({
        where: { workspaceId_email: { workspaceId, email } },
        create: { workspaceId, email, tokenHash, expiresAt },
        update: { tokenHash, expiresAt, acceptedAt: null },
      });
      return workspace.name;
    });
    const link = this.inviteMailer.link(code);
    const delivery = await this.inviteMailer.send(email, workspaceName, link);
    return { email, code, expiresAt, link, delivery };
  }

  async join(userId: string, email: string, code: string) {
    return this.prisma.$transaction(async (db) => {
      const invite = await db.workspaceInvite.findUnique({ where: { tokenHash: hashCode(code) } });
      const now = new Date();
      if (!invite || invite.email !== email.toLowerCase() || invite.expiresAt <= now) {
        throw new BadRequestException('This invitation is invalid, expired, or belongs to another email');
      }
      const { workspaceId } = invite;
      const claimed = await db.workspaceInvite.updateMany({
        where: { id: invite.id, tokenHash: invite.tokenHash, acceptedAt: null, expiresAt: { gt: now } },
        data: { acceptedAt: now },
      });
      const membership = { workspaceId, userId };
      if (claimed.count === 0) {
        await requireWorkspaceMember(db, userId, workspaceId);
        return { workspaceId };
      }
      await db.workspaceMember.upsert({
        where: { workspaceId_userId: membership },
        create: membership,
        update: {},
      });
      return { workspaceId };
    });
  }

  async removeMember(userId: string, workspaceId: string, memberId: string) {
    return this.prisma.$transaction(async (db) => {
      await requireWorkspaceOwner(db, userId, workspaceId);
      const removed = await db.workspaceMember.deleteMany({ where: { id: memberId, workspaceId, role: 'MEMBER' } });
      if (!removed.count) throw new NotFoundException('Member not found');
      return { id: memberId };
    });
  }
}
