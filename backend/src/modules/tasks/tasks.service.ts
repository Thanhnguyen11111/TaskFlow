import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { serializableTransaction } from '../../prisma/serializable-transaction';
import { scheduleDeadlineEmail } from '../mail/task-email-events';
import { notifyAssignee, notifyCommentParticipants } from '../notifications/notification-events';
import { projectTaskAccess, taskAccess } from './task-access';
import { requireProjectMember } from '../workspaces/workspace-access';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { QueryTaskDto } from './dto/query-task.dto';
import { CreateSubtaskDto } from './dto/create-subtask.dto';
import { UpdateSubtaskDto } from './dto/update-subtask.dto';
import { Prisma, TaskRecurrence, TaskStatus } from '@prisma/client';

function nextDeadline(date: Date, recurrence: TaskRecurrence, monthDay: number) {
  const next = new Date(date);
  if (recurrence === 'MONTHLY') {
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
    next.setUTCDate(Math.min(monthDay, lastDay));
  } else {
    next.setUTCDate(next.getUTCDate() + (recurrence === 'WEEKLY' ? 7 : 1));
  }
  return next;
}

function localClock(date: Date, timeZone: string) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  const parts = Object.fromEntries(format.formatToParts(date).map(({ type, value }) => [type, Number(value)]));
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second, date.getUTCMilliseconds()));
}

function utcInstant(local: Date, timeZone: string) {
  const initialOffset = localClock(local, timeZone).getTime() - local.getTime();
  const estimate = new Date(local.getTime() - initialOffset);
  const adjustment = local.getTime() - localClock(estimate, timeZone).getTime();
  return new Date(estimate.getTime() + adjustment);
}

const TASK_INCLUDE = {
  assignee: { select: { id: true, user: { select: { id: true, name: true } } } },
  tags: true,
  workspaceTags: true,
  subtasks: {
    orderBy: { position: 'asc' as const },
  },
};

type TaskWithRelations = Prisma.TaskGetPayload<{ include: typeof TASK_INCLUDE }>;

function taskResponse({ workspaceTags, tags, ...task }: TaskWithRelations) {
  return { ...task, tags: task.projectId ? workspaceTags : tags };
}

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, createTaskDto: CreateTaskDto) {
    if (createTaskDto.status !== 'DONE' && !createTaskDto.projectId && !createTaskDto.dueDate) {
      return taskResponse(await this.createTask(this.prisma, userId, createTaskDto));
    }
    const task = await serializableTransaction(this.prisma, async (tx) => {
      const task = await this.createTask(tx, userId, createTaskDto);
      await notifyAssignee(tx, task.id, task.assignee?.user.id, userId);
      await scheduleDeadlineEmail(tx, task);
      return createTaskDto.status === 'DONE' ? this.createNextOccurrence(tx, task) : task;
    });
    return taskResponse(task);
  }

  private async createTask(db: Prisma.TransactionClient, userId: string, dto: CreateTaskDto) {
    const { tagIds, projectId, assigneeId, ...data } = dto;
    await this.validateTaskScope(db, userId, projectId, assigneeId, tagIds);
    const tagRelation = projectId ? 'workspaceTags' : 'tags';

    return db.task.create({
      data: {
        title: data.title.trim(),
        description: data.description?.trim() || null,
        status: data.status || undefined,
        priority: data.priority || undefined,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        recurrence: data.recurrence,
        recurrenceTimeZone: data.recurrenceTimeZone,
        userId,
        projectId: projectId ?? null,
        assigneeId: assigneeId ?? null,
        ...(tagIds?.length && { [tagRelation]: { connect: [...new Set(tagIds)].map((id) => ({ id })) } }),
        ...(data.status === 'DONE' && {
          activity: { create: { kind: 'STATUS', message: 'Created as Done', value: 'DONE' } },
        }),
      },
      include: TASK_INCLUDE,
    });
  }

  private async scope(db: Prisma.TransactionClient, userId: string, projectId?: string): Promise<Prisma.TaskWhereInput> {
    if (!projectId) return { userId, projectId: null };
    await requireProjectMember(db, userId, projectId);
    return { projectId, ...projectTaskAccess(userId) };
  }

  private async validateTaskScope(
    db: Prisma.TransactionClient,
    userId: string,
    projectId?: string | null,
    assigneeId?: string | null,
    tagIds?: string[],
  ) {
    if (!projectId) {
      if (assigneeId) throw new BadRequestException('Only project tasks can be assigned');
      if (tagIds?.length) await this.validateUserTags(userId, tagIds, db);
      return;
    }

    const project = await requireProjectMember(db, userId, projectId);
    if (tagIds?.length) {
      const ids = [...new Set(tagIds)];
      const count = await db.workspaceTag.count({ where: { id: { in: ids }, workspaceId: project.workspaceId } });
      if (count !== ids.length) throw new BadRequestException('Tags must belong to this workspace');
    }
    if (assigneeId) {
      const member = await db.workspaceMember.findFirst({
        where: { id: assigneeId, workspaceId: project.workspaceId },
        select: { id: true },
      });
      if (!member) throw new BadRequestException('Assignee must be a member of this workspace');
    }
  }

  private async taskWhere(userId: string, query: QueryTaskDto): Promise<Prisma.TaskWhereInput> {
    const { search, status, priority, tagId, dueFrom, dueBefore, projectId, assignedToMe } = query;
    const scope = await this.scope(this.prisma, userId, projectId);
    const tagRelation = projectId ? 'workspaceTags' : 'tags';
    return {
      ...scope,
      ...(assignedToMe === 'true' && { assignee: { userId } }),
      ...(search && { title: { contains: search } }),
      ...(status && { status }),
      ...(priority && { priority }),
      ...(tagId && { [tagRelation]: { some: { id: tagId } } }),
      ...((dueFrom || dueBefore) && {
        dueDate: {
          gte: dueFrom ? new Date(dueFrom) : undefined,
          lt: dueBefore ? new Date(dueBefore) : undefined,
        },
      }),
    };
  }

  async exportTasks(userId: string, query: QueryTaskDto) {
    const tasks = await this.prisma.task.findMany({
      where: await this.taskWhere(userId, query),
      orderBy: [{ [query.sortBy ?? 'createdAt']: query.sortOrder ?? 'desc' }, { id: 'asc' }],
      include: TASK_INCLUDE,
    });
    return tasks.map(taskResponse);
  }

  async notifications(userId: string) {
    const now = new Date();
    const tasks = await this.prisma.task.findMany({
      where: {
        userId,
        projectId: null,
        status: { not: 'DONE' },
        dueDate: { lte: new Date(now.getTime() + 86_400_000) },
      },
      orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
      select: { id: true, title: true, dueDate: true },
    });
    return tasks.map((task) => ({
      ...task,
      overdue: task.dueDate! < now,
    }));
  }

  async getActivity(userId: string, taskId: string) {
    await this.findAccessibleTask(userId, taskId);
    return this.prisma.taskActivity.findMany({
      where: { taskId, task: taskAccess(userId) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { author: { select: { id: true, name: true } } },
    });
  }

  async addNote(userId: string, taskId: string, message: string) {
    return serializableTransaction(this.prisma, async (tx) => {
      const task = await this.findAccessibleTask(userId, taskId, tx);
      const note = await tx.taskActivity.create({
        data: { taskId, authorId: userId, kind: 'NOTE', message: message.trim() },
        include: { author: { select: { id: true, name: true } } },
      });
      if (task.projectId) await notifyCommentParticipants(tx, { ...task, projectId: task.projectId }, userId);
      return note;
    });
  }

  async findAll(userId: string, query: QueryTaskDto) {
    const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc' } = query;
    const where = await this.taskWhere(userId, query);

    const skip = (page - 1) * limit;

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }],
        include: TASK_INCLUDE,
      }),
      this.prisma.task.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: tasks.map(taskResponse),
      meta: {
        total,
        page,
        limit,
        totalPages: totalPages === 0 ? 1 : totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async findOne(userId: string, id: string) {
    return taskResponse(await this.findAccessibleTask(userId, id));
  }

  private async findAccessibleTask(
    userId: string,
    id: string,
    db: Prisma.TransactionClient = this.prisma,
    scope = taskAccess(userId),
  ) {
    const task = await db.task.findFirst({
      where: { id, ...scope },
      include: TASK_INCLUDE,
    });

    if (!task) {
      throw new NotFoundException(`Task with ID "${id}" not found`);
    }

    return task;
  }

  async update(userId: string, id: string, dto: UpdateTaskDto) {
    const task = await serializableTransaction(this.prisma, (tx) => this.applyTaskUpdate(tx, userId, id, dto));
    return taskResponse(task);
  }

  async updateStatus(userId: string, id: string, dto: UpdateTaskStatusDto) {
    return this.update(userId, id, dto);
  }

  async bulkStatus(userId: string, ids: string[], status: TaskStatus, projectId?: string) {
    const uniqueIds = [...new Set(ids)].sort();
    await serializableTransaction(this.prisma, async (tx) => {
      const scope = await this.scope(tx, userId, projectId);
      for (const id of uniqueIds) {
        await this.applyTaskUpdate(tx, userId, id, { status }, scope);
      }
    });
    return { count: uniqueIds.length };
  }

  async bulkDelete(userId: string, ids: string[], projectId?: string) {
    const uniqueIds = [...new Set(ids)];
    return serializableTransaction(this.prisma, async (tx) => {
      const scope = await this.scope(tx, userId, projectId);
      const result = await tx.task.deleteMany({ where: { ...scope, id: { in: uniqueIds } } });
      if (result.count !== uniqueIds.length) {
        throw new NotFoundException('One or more selected tasks were not found');
      }
      return result;
    });
  }

  private async applyTaskUpdate(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
    dto: UpdateTaskDto,
    scope?: Prisma.TaskWhereInput,
  ) {
    const existing = await this.findAccessibleTask(userId, id, tx, scope);
    const { tagIds, title, description, priority, status, dueDate, recurrence, recurrenceTimeZone, assigneeId } = dto;
    if (assigneeId !== undefined || tagIds?.length) {
      await this.validateTaskScope(tx, userId, existing.projectId, assigneeId, tagIds);
    }
    const tagRelation = existing.projectId ? 'workspaceTags' : 'tags';

    const activity: Prisma.TaskActivityCreateWithoutTaskInput[] = [];
    if (status && status !== existing.status) {
      const name = (value: TaskStatus) => ({ TODO: 'To Do', IN_PROGRESS: 'In Progress', DONE: 'Done' })[value];
      activity.push({
        kind: 'STATUS',
        message: `Moved from ${name(existing.status)} to ${name(status)}`,
        value: status,
      });
    }
    if (priority && priority !== existing.priority) {
      activity.push({
        kind: 'PRIORITY',
        message: `Changed priority from ${existing.priority.toLowerCase()} to ${priority.toLowerCase()}`,
        value: priority,
      });
    }

    const nextDueDate = typeof dueDate === 'string' ? new Date(dueDate) : dueDate;
    const resetAnchor = (recurrence !== undefined && recurrence !== existing.recurrence)
      || (recurrenceTimeZone !== undefined && recurrenceTimeZone !== existing.recurrenceTimeZone)
      || (dueDate !== undefined && nextDueDate?.getTime() !== existing.dueDate?.getTime());

    const updated = await tx.task.update({
      where: { id },
      data: {
        ...(typeof title === 'string' && { title: title.trim() }),
        ...(description !== undefined && { description: description?.trim() || null }),
        ...(status && { status }),
        ...(priority && { priority }),
        ...(assigneeId !== undefined && { assigneeId }),
        ...(dueDate !== undefined && { dueDate: nextDueDate }),
        ...(recurrence !== undefined && { recurrence }),
        ...(recurrenceTimeZone !== undefined && { recurrenceTimeZone }),
        ...(resetAnchor && { recurrenceDay: null }),
        ...(Array.isArray(tagIds) && { [tagRelation]: { set: [...new Set(tagIds)].map((tagId) => ({ id: tagId })) } }),
        ...(activity.length > 0 && { activity: { create: activity } }),
      },
      include: TASK_INCLUDE,
    });
    const completed = status === 'DONE' && existing.status !== 'DONE';
    const reopened = existing.status === 'DONE' && updated.status !== 'DONE';
    const reassigned = assigneeId !== undefined && assigneeId !== existing.assigneeId;
    const rescheduled = dueDate !== undefined && nextDueDate?.getTime() !== existing.dueDate?.getTime();
    if (completed || reassigned || rescheduled) {
      await tx.notification.deleteMany({ where: { taskId: id, kind: 'DEADLINE' } });
      await tx.taskEmail.deleteMany({ where: { taskId: id, kind: 'DEADLINE', status: { not: 'SENT' } } });
    }
    if (reassigned) {
      await tx.taskEmail.updateMany({
        where: { taskId: id, kind: 'ASSIGNMENT', status: 'PENDING' },
        data: { status: 'SKIPPED' },
      });
      await notifyAssignee(tx, id, updated.assignee?.user.id, userId);
    }
    if (reassigned || rescheduled || reopened) await scheduleDeadlineEmail(tx, updated);
    return completed ? this.createNextOccurrence(tx, updated) : updated;
  }

  private async createNextOccurrence(
    tx: Prisma.TransactionClient,
    task: TaskWithRelations,
  ) {
    if (!task.recurrence || task.nextOccurrenceCreated) return task;

    const timeZone = task.recurrenceTimeZone ?? 'UTC';
    const date = localClock(task.dueDate ?? new Date(), timeZone);
    const monthDay = task.recurrenceDay ?? date.getUTCDate();
    const dueDate = utcInstant(nextDeadline(date, task.recurrence, monthDay), timeZone);
    const next = await tx.task.create({
      data: {
        title: task.title,
        description: task.description,
        userId: task.userId,
        projectId: task.projectId,
        assigneeId: task.assigneeId,
        priority: task.priority,
        recurrence: task.recurrence,
        recurrenceTimeZone: task.recurrenceTimeZone,
        recurrenceDay: task.recurrence === 'MONTHLY' ? monthDay : null,
        dueDate,
        ...(task.projectId
          ? { workspaceTags: { connect: task.workspaceTags.map(({ id }) => ({ id })) } }
          : { tags: { connect: task.tags.map(({ id }) => ({ id })) } }),
        subtasks: { create: task.subtasks.map(({ title, position }) => ({ title, position })) },
      },
    });
    if (task.assignee) await notifyAssignee(tx, next.id, task.assignee.user.id, null);
    await scheduleDeadlineEmail(tx, { ...next, assignee: task.assignee });
    return tx.task.update({
      where: { id: task.id },
      data: { nextOccurrenceCreated: true },
      include: TASK_INCLUDE,
    });
  }

  async remove(userId: string, id: string) {
    const result = await this.prisma.task.deleteMany({ where: { id, ...taskAccess(userId) } });
    if (!result.count) throw new NotFoundException(`Task with ID "${id}" not found`);

    return {
      message: 'Task deleted successfully',
      id,
    };
  }

  async addSubtask(
    userId: string,
    taskId: string,
    createSubtaskDto: CreateSubtaskDto,
  ) {
    return serializableTransaction(this.prisma, async (tx) => {
      await this.findAccessibleTask(userId, taskId, tx);
      const last = await tx.subtask.findFirst({
        where: { taskId },
        orderBy: { position: 'desc' },
        select: { position: true },
      });
      return tx.subtask.create({
        data: { title: createSubtaskDto.title.trim(), position: (last?.position ?? -1) + 1, taskId },
      });
    });
  }

  async updateSubtask(
    userId: string,
    taskId: string,
    subtaskId: string,
    updateSubtaskDto: UpdateSubtaskDto,
  ) {
    return serializableTransaction(this.prisma, async (tx) => {
      await this.findAccessibleTask(userId, taskId, tx);
      const existing = await tx.subtask.findFirst({ where: { id: subtaskId, taskId } });
      if (!existing) {
        throw new NotFoundException(`Subtask with ID "${subtaskId}" not found`);
      }

      const updated = await tx.subtask.update({
        where: { id: subtaskId },
        data: {
          ...(typeof updateSubtaskDto.title === 'string' && { title: updateSubtaskDto.title.trim() }),
          ...(typeof updateSubtaskDto.isCompleted === 'boolean' && { isCompleted: updateSubtaskDto.isCompleted }),
        },
      });
      if (!existing.isCompleted && updated.isCompleted) {
        await tx.taskActivity.create({
          data: { taskId, kind: 'SUBTASK', message: `Completed checklist step “${updated.title}”` },
        });
      }
      return updated;
    });
  }

  async removeSubtask(userId: string, taskId: string, subtaskId: string) {
    const result = await this.prisma.subtask.deleteMany({
      where: { id: subtaskId, taskId, task: taskAccess(userId) },
    });
    if (!result.count) {
      throw new NotFoundException(`Subtask with ID "${subtaskId}" not found`);
    }
    return { message: 'Subtask deleted successfully', id: subtaskId };
  }

  private async validateUserTags(
    userId: string,
    tagIds: string[],
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    const uniqueTagIds = [...new Set(tagIds)];
    const validCount = await db.tag.count({
      where: {
        id: { in: uniqueTagIds },
        userId,
      },
    });

    if (validCount !== uniqueTagIds.length) {
      throw new BadRequestException(
        'One or more tags do not exist or do not belong to you',
      );
    }
  }
}
