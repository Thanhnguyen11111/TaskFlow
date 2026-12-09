import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CollaborationChange, CollaborationService } from '../collaboration/collaboration.service';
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
  project: { select: { workspaceId: true } },
  tags: true,
  workspaceTags: true,
  subtasks: {
    orderBy: { position: 'asc' as const },
  },
};

type TaskWithRelations = Prisma.TaskGetPayload<{ include: typeof TASK_INCLUDE }>;

function taskResponse({ workspaceTags, tags, project: _project, ...task }: TaskWithRelations) {
  return { ...task, tags: task.projectId ? workspaceTags : tags };
}

function checklistAdditions(titles: string[] = [], existing: TaskWithRelations['subtasks'] = []) {
  const seen = new Set(existing.map(({ title }) => title.trim().toLowerCase()));
  let position = (existing.at(-1)?.position ?? -1) + 1;
  const additions: { title: string; position: number }[] = [];
  for (const value of titles) {
    const title = value.trim();
    const key = title.toLowerCase();
    if (!title || seen.has(key)) continue;
    seen.add(key);
    additions.push({ title, position: position++ });
  }
  return additions;
}

function describeTaskChanges(before: TaskWithRelations, after: TaskWithRelations, dto: UpdateTaskDto) {
  const changes: Prisma.InputJsonObject[] = [
    ['Title', dto.title, before.title, after.title],
    ['Status', dto.status, before.status, after.status],
    ['Priority', dto.priority, before.priority, after.priority],
    ['Deadline', dto.dueDate, before.dueDate?.toISOString(), after.dueDate?.toISOString()],
    ['Recurrence', dto.recurrence, before.recurrence, after.recurrence],
    ['Recurrence time zone', dto.recurrenceTimeZone, before.recurrenceTimeZone, after.recurrenceTimeZone],
  ].flatMap(([field, input, from, to]) => input !== undefined && (from ?? null) !== (to ?? null)
    ? [{ field: String(field), from: from ?? null, to: to ?? null }]
    : []);
  if (dto.assigneeId !== undefined && before.assigneeId !== after.assigneeId) {
    changes.push({ field: 'Assignee', from: before.assignee?.user.name ?? null, to: after.assignee?.user.name ?? null });
  }
  if (dto.tagIds !== undefined) {
    const oldTags = (before.projectId ? before.workspaceTags : before.tags) ?? [];
    const newTags = (after.projectId ? after.workspaceTags : after.tags) ?? [];
    const ids = (tags: typeof oldTags) => tags.map(({ id }) => id).sort().join(',');
    if (ids(oldTags) !== ids(newTags)) {
      const names = (tags: typeof oldTags) => tags.map(({ name }) => name).sort().join(', ') || null;
      changes.push({ field: 'Tags', from: names(oldTags), to: names(newTags) });
    }
  }
  if (dto.description !== undefined && before.description !== after.description) changes.push({ field: 'Description' });
  return changes;
}

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService, private collaboration: CollaborationService) {}

  async create(userId: string, createTaskDto: CreateTaskDto) {
    const task = await this.collaboration.mutate(userId, async (change) => {
      const tx = change.db;
      const task = await this.createTask(tx, userId, createTaskDto);
      await notifyAssignee(tx, task.id, task.assignee?.user.id, userId);
      await scheduleDeadlineEmail(tx, task);
      await change.task(task, 'TASK_CREATED');
      return createTaskDto.status === 'DONE' ? this.createNextOccurrence(change, task) : task;
    });
    return taskResponse(task);
  }

  private async createTask(db: Prisma.TransactionClient, userId: string, dto: CreateTaskDto) {
    const { tagIds, projectId, assigneeId, subtaskTitles, ...data } = dto;
    await this.validateTaskScope(db, userId, projectId, assigneeId, tagIds);
    const tagRelation = projectId ? 'workspaceTags' : 'tags';
    const subtasks = checklistAdditions(subtaskTitles ?? []);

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
        ...(subtasks.length > 0 && { subtasks: { create: subtasks } }),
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
    return this.collaboration.mutate(userId, async (change) => {
      const tx = change.db;
      const task = await this.findAccessibleTask(userId, taskId, tx);
      const note = await tx.taskActivity.create({
        data: { taskId, authorId: userId, kind: 'NOTE', message: message.trim() },
        include: { author: { select: { id: true, name: true } } },
      });
      if (task.projectId) await notifyCommentParticipants(tx, { ...task, projectId: task.projectId }, userId);
      await change.task(task, 'COMMENT_ADDED');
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
    const task = await this.collaboration.mutate(userId, (change) => this.applyTaskUpdate(change, userId, id, dto));
    return taskResponse(task);
  }

  async updateStatus(userId: string, id: string, dto: UpdateTaskStatusDto) {
    return this.update(userId, id, dto);
  }

  async bulkStatus(userId: string, ids: string[], status: TaskStatus, projectId?: string) {
    const uniqueIds = [...new Set(ids)].sort();
    await this.collaboration.mutate(userId, async (change) => {
      const scope = await this.scope(change.db, userId, projectId);
      for (const id of uniqueIds) {
        await this.applyTaskUpdate(change, userId, id, { status }, scope);
      }
    });
    return { count: uniqueIds.length };
  }

  async bulkDelete(userId: string, ids: string[], projectId?: string) {
    const uniqueIds = [...new Set(ids)];
    return this.collaboration.mutate(userId, async (change) => {
      const tx = change.db;
      const scope = await this.scope(tx, userId, projectId);
      const where = { ...scope, id: { in: uniqueIds } };
      const tasks = await tx.task.findMany({ where, select: { id: true, title: true, projectId: true, project: TASK_INCLUDE.project } });
      if (tasks.length !== uniqueIds.length) {
        throw new NotFoundException('One or more selected tasks were not found');
      }
      const result = await tx.task.deleteMany({ where });
      for (const task of tasks) await change.task(task, 'TASK_DELETED');
      return result;
    });
  }

  private async applyTaskUpdate(
    change: CollaborationChange,
    userId: string,
    id: string,
    dto: UpdateTaskDto,
    scope?: Prisma.TaskWhereInput,
  ) {
    const tx = change.db;
    const existing = await this.findAccessibleTask(userId, id, tx, scope);
    const { tagIds, title, description, priority, status, dueDate, recurrence, recurrenceTimeZone, assigneeId, subtaskTitles } = dto;
    if (assigneeId !== undefined || tagIds?.length) {
      await this.validateTaskScope(tx, userId, existing.projectId, assigneeId, tagIds);
    }
    const tagRelation = existing.projectId ? 'workspaceTags' : 'tags';
    const subtasks = checklistAdditions(subtaskTitles ?? [], existing.subtasks);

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
        ...(subtasks.length > 0 && { subtasks: { create: subtasks } }),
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
    const fields = describeTaskChanges(existing, updated, dto);
    if (fields.length) await change.task(updated, 'TASK_UPDATED', { changes: fields });
    if (subtasks.length) await change.task(updated, 'SUBTASK_CREATED', { note: subtasks.map(({ title }) => title).join(', ') });
    return completed ? this.createNextOccurrence(change, updated) : updated;
  }

  private async createNextOccurrence(
    change: CollaborationChange,
    task: TaskWithRelations,
  ) {
    if (!task.recurrence || task.nextOccurrenceCreated) return task;

    const tx = change.db;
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
    await change.task({ ...next, project: task.project }, 'TASK_CREATED', { note: 'Recurring occurrence' });
    return tx.task.update({
      where: { id: task.id },
      data: { nextOccurrenceCreated: true },
      include: TASK_INCLUDE,
    });
  }

  async remove(userId: string, id: string) {
    return this.collaboration.mutate(userId, async (change) => {
      const task = await this.findAccessibleTask(userId, id, change.db);
      await change.db.task.delete({ where: { id } });
      await change.task(task, 'TASK_DELETED');
      return { message: 'Task deleted successfully', id };
    });
  }

  async addSubtask(
    userId: string,
    taskId: string,
    createSubtaskDto: CreateSubtaskDto,
  ) {
    return this.collaboration.mutate(userId, async (change) => {
      const tx = change.db;
      const task = await this.findAccessibleTask(userId, taskId, tx);
      const last = await tx.subtask.findFirst({
        where: { taskId },
        orderBy: { position: 'desc' },
        select: { position: true },
      });
      const subtask = await tx.subtask.create({
        data: { title: createSubtaskDto.title.trim(), position: (last?.position ?? -1) + 1, taskId },
      });
      await change.task(task, 'SUBTASK_CREATED', { step: subtask.title });
      return subtask;
    });
  }

  async updateSubtask(
    userId: string,
    taskId: string,
    subtaskId: string,
    updateSubtaskDto: UpdateSubtaskDto,
  ) {
    return this.collaboration.mutate(userId, async (change) => {
      const tx = change.db;
      const task = await this.findAccessibleTask(userId, taskId, tx);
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
      if (updated.title !== existing.title || updated.isCompleted !== existing.isCompleted) {
        await change.task(task, 'SUBTASK_UPDATED', { step: updated.title, completed: updated.isCompleted });
      }
      return updated;
    });
  }

  async removeSubtask(userId: string, taskId: string, subtaskId: string) {
    return this.collaboration.mutate(userId, async (change) => {
      const task = await this.findAccessibleTask(userId, taskId, change.db);
      const subtask = await change.db.subtask.findFirst({ where: { id: subtaskId, taskId } });
      if (!subtask) throw new NotFoundException(`Subtask with ID "${subtaskId}" not found`);
      await change.db.subtask.delete({ where: { id: subtaskId } });
      await change.task(task, 'SUBTASK_DELETED', { step: subtask.title });
      return { message: 'Subtask deleted successfully', id: subtaskId };
    });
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
