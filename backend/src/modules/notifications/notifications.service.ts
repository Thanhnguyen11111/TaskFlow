import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { serializableTransaction } from '../../prisma/serializable-transaction';
import { deadlineTaskAccess, taskAccess } from '../tasks/task-access';

const PAGE_SIZE = 12;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  private visible(userId: string, now = new Date()): Prisma.NotificationWhereInput {
    return {
      recipientId: userId,
      OR: [
        { kind: { not: 'DEADLINE' }, task: taskAccess(userId) },
        { kind: 'DEADLINE', task: { ...deadlineTaskAccess(userId), dueDate: { lte: this.deadlineCutoff(now) } } },
      ],
    };
  }

  private deadlineCutoff(now: Date) {
    return new Date(now.getTime() + 86_400_000);
  }

  async list(userId: string, page = 1) {
    const now = new Date();
    const where = this.visible(userId, now);
    return serializableTransaction(this.prisma, async (db) => {
      const dueTasks = await db.task.findMany({
        where: {
          ...deadlineTaskAccess(userId),
          dueDate: { lte: this.deadlineCutoff(now) },
          notifications: { none: { recipientId: userId, kind: 'DEADLINE' } },
        },
        select: { id: true, dueDate: true },
      });
      if (dueTasks.length) {
        await db.notification.createMany({
          data: dueTasks.map(({ id, dueDate }) => ({
            kind: 'DEADLINE', recipientId: userId, taskId: id, eventKey: `deadline:${dueDate!.toISOString()}`,
          })),
          skipDuplicates: true,
        });
      }

      const [total, unread] = await Promise.all([
        db.notification.count({ where }),
        db.notification.count({ where: { ...where, readAt: null } }),
      ]);
      const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      const currentPage = Math.min(page, totalPages);
      const items = await db.notification.findMany({
        where,
        skip: (currentPage - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true, kind: true, readAt: true, createdAt: true,
          actor: { select: { name: true } },
          task: { select: {
            id: true, title: true, dueDate: true,
            project: { select: { id: true, name: true, workspaceId: true } },
          } },
        },
      });
      return { items, unread, page: currentPage, totalPages };
    });
  }

  async setRead(userId: string, id: string, read: boolean) {
    const readAt = read ? new Date() : null;
    const result = await this.prisma.notification.updateMany({
      where: { id, ...this.visible(userId) },
      data: { readAt },
    });
    if (!result.count) throw new NotFoundException('Notification not found');
    return { id, readAt };
  }

  async markAllRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { ...this.visible(userId), readAt: null },
      data: { readAt: new Date() },
    });
  }
}
