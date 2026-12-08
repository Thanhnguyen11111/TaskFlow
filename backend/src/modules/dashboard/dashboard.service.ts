import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getAnalytics(userId: string, timeZone = 'UTC') {
    let dateFormat: Intl.DateTimeFormat;
    try {
      dateFormat = new Intl.DateTimeFormat('sv-SE', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      });
    } catch {
      throw new BadRequestException('Unknown time zone');
    }

    const now = new Date();
    const today = Date.parse(dateFormat.format(now));
    const day = 86_400_000;
    const days = new Map(
      Array.from({ length: 7 }, (_, index) => [
        new Date(today - (6 - index) * day).toISOString().slice(0, 10), new Set<string>(),
      ]),
    );

    const [priorities, tags, completions] = await Promise.all([
      this.prisma.task.groupBy({ by: ['priority'], where: { userId, projectId: null }, _count: { _all: true } }),
      this.prisma.tag.findMany({
        where: { userId },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, color: true, _count: { select: { tasks: true } } },
      }),
      this.prisma.taskActivity.findMany({
        where: {
          task: { userId, projectId: null },
          kind: 'STATUS',
          value: 'DONE',
          createdAt: { gte: new Date(today - 7 * day), lte: now },
        },
        select: { createdAt: true, taskId: true },
      }),
    ]);

    for (const completion of completions) {
      days.get(dateFormat.format(completion.createdAt))?.add(completion.taskId);
    }

    return {
      priorities: priorities.map(({ priority, _count }) => ({ priority, count: _count._all })),
      tags: tags.map(({ _count, ...tag }) => ({ ...tag, count: _count.tasks })),
      completions: Array.from(days, ([date, tasks]) => ({ date, count: tasks.size })),
    };
  }

  async getStats(userId: string) {
    const now = new Date();

    const [totalTasks, completedTasks, inProgressTasks, pendingTasks, overdueTasks] =
      await Promise.all([
        this.prisma.task.count({
          where: { userId, projectId: null },
        }),
        this.prisma.task.count({
          where: { userId, projectId: null, status: 'DONE' },
        }),
        this.prisma.task.count({
          where: { userId, projectId: null, status: 'IN_PROGRESS' },
        }),
        this.prisma.task.count({
          where: { userId, projectId: null, status: 'TODO' },
        }),
        this.prisma.task.count({
          where: {
            userId,
            projectId: null,
            status: { not: 'DONE' },
            dueDate: { lt: now },
          },
        }),
      ]);

    const completionRate =
      totalTasks > 0 ? Number(((completedTasks / totalTasks) * 100).toFixed(1)) : 0;

    return {
      totalTasks,
      completedTasks,
      inProgressTasks,
      pendingTasks,
      overdueTasks,
      completionRate,
    };
  }
}
