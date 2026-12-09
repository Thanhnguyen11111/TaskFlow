import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CollaborationService } from '../collaboration/collaboration.service';
import { WorkspaceRealtime } from '../collaboration/workspace-realtime';

describe('TasksService', () => {
  let service: TasksService;
  let realtime: { publishWorkspace: jest.Mock; publishTasks: jest.Mock };
  let prisma: {
    $transaction: jest.Mock;
    task: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      deleteMany: jest.Mock;
    };
    tag: {
      count: jest.Mock;
    };
    subtask: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    project: { findFirst: jest.Mock };
    workspaceMember: { findFirst: jest.Mock };
    workspaceTag: { count: jest.Mock };
    taskActivity: { create: jest.Mock };
    notification: { create: jest.Mock; deleteMany: jest.Mock };
    taskEmail: { create: jest.Mock; updateMany: jest.Mock; deleteMany: jest.Mock; upsert: jest.Mock };
    workspaceAuditEntry: { create: jest.Mock };
    dashboardRevision: { upsert: jest.Mock };
  };

  beforeEach(async () => {
    realtime = { publishWorkspace: jest.fn(), publishTasks: jest.fn() };
    prisma = {
      $transaction: jest.fn((work) => work(prisma)),
      task: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      },
      tag: {
        count: jest.fn(),
      },
      subtask: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      project: { findFirst: jest.fn() },
      workspaceMember: { findFirst: jest.fn() },
      workspaceTag: { count: jest.fn() },
      taskActivity: { create: jest.fn() },
      notification: { create: jest.fn(), deleteMany: jest.fn() },
      taskEmail: { create: jest.fn(), updateMany: jest.fn(), deleteMany: jest.fn(), upsert: jest.fn() },
      workspaceAuditEntry: { create: jest.fn() },
      dashboardRevision: { upsert: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        CollaborationService,
        { provide: WorkspaceRealtime, useValue: realtime },
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
  });

  it('should create task when all tagIds belong to the user', async () => {
    prisma.tag.count.mockResolvedValue(2);
    prisma.task.create.mockResolvedValue({ id: 'task-1', title: 'Test Task' });

    const res = await service.create('user-1', {
      title: 'Test Task',
      tagIds: ['tag-1', 'tag-2'],
    });

    expect(res.id).toBe('task-1');
    expect(prisma.tag.count).toHaveBeenCalledWith({
      where: { id: { in: ['tag-1', 'tag-2'] }, userId: 'user-1' },
    });
  });

  it('should reject create with BadRequestException when tagIds contain another user tag (IDOR check)', async () => {
    prisma.tag.count.mockResolvedValue(1);

    await expect(
      service.create('user-1', {
        title: 'Malicious Task',
        tagIds: ['tag-1', 'other-users-tag'],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException if task does not exist or belongs to another user', async () => {
    prisma.task.findFirst.mockResolvedValue(null);

    await expect(service.findOne('user-1', 'task-999')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should add and toggle a subtask for an owned task', async () => {
    prisma.task.findFirst.mockResolvedValue({ id: 'task-1', userId: 'user-1' });
    prisma.subtask.findFirst.mockResolvedValueOnce(null);
    prisma.subtask.create.mockResolvedValue({
      id: 'sub-1',
      title: 'Step 1',
      isCompleted: false,
      position: 0,
      taskId: 'task-1',
    });

    const created = await service.addSubtask('user-1', 'task-1', {
      title: 'Step 1',
    });
    expect(created.id).toBe('sub-1');

    prisma.subtask.findFirst.mockResolvedValue(created);
    prisma.subtask.update.mockResolvedValue({ ...created, isCompleted: true });

    const updated = await service.updateSubtask('user-1', 'task-1', 'sub-1', {
      isCompleted: true,
    });
    expect(updated.isCompleted).toBe(true);
    expect(prisma.taskActivity.create).toHaveBeenCalledWith({
      data: { taskId: 'task-1', kind: 'SUBTASK', message: 'Completed checklist step “Step 1”' },
    });
  });

  it('rejects assigning a project task to someone outside the project workspace', async () => {
    prisma.project.findFirst.mockResolvedValue({ workspaceId: 'workspace-1' });
    prisma.workspaceMember.findFirst.mockResolvedValue(null);
    await expect(service.create('user-1', {
      title: 'Project task', projectId: 'project-1', assigneeId: 'foreign-member',
    })).rejects.toThrow(BadRequestException);
    expect(prisma.workspaceMember.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-member', workspaceId: 'workspace-1' },
      select: { id: true },
    });
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it('connects workspace tags when creating a project task and returns them as task tags', async () => {
    const tag = { id: 'workspace-tag', name: 'Launch', color: '#6366f1' };
    prisma.project.findFirst.mockResolvedValue({ workspaceId: 'workspace-1' });
    prisma.workspaceTag.count.mockResolvedValue(1);
    prisma.task.create.mockResolvedValue({ id: 'task-1', projectId: 'project-1', tags: [], workspaceTags: [tag] });

    const result = await service.create('member-1', { title: 'Review', projectId: 'project-1', tagIds: [tag.id] });

    expect(result.tags).toEqual([tag]);
    expect(prisma.task.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ workspaceTags: { connect: [{ id: tag.id }] } }),
    }));
    expect(prisma.tag.count).not.toHaveBeenCalled();
  });

  it('rejects tags from outside the task workspace', async () => {
    prisma.project.findFirst.mockResolvedValue({ workspaceId: 'workspace-1' });
    prisma.workspaceTag.count.mockResolvedValue(0);
    await expect(service.create('member-1', {
      title: 'Review', projectId: 'project-1', tagIds: ['another-workspace-tag'],
    })).rejects.toThrow('Tags must belong to this workspace');
    expect(prisma.workspaceTag.count).toHaveBeenCalledWith({
      where: { id: { in: ['another-workspace-tag'] }, workspaceId: 'workspace-1' },
    });
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it('requires project membership even when the viewer created the project task', async () => {
    prisma.task.findFirst.mockResolvedValue(null);
    await expect(service.findOne('former-member', 'task-1')).rejects.toThrow(NotFoundException);
    expect(prisma.task.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'task-1',
        OR: [
          { userId: 'former-member', projectId: null },
          { project: { workspace: { members: { some: { userId: 'former-member' } } } } },
        ],
      },
    }));
  });

  it('notifies the new assignee and clears the former deadline reminder when reassigning', async () => {
    const task = { id: 'task-1', status: 'TODO', projectId: 'project-1', assigneeId: 'old-member' };
    prisma.task.findFirst.mockResolvedValue(task);
    prisma.project.findFirst.mockResolvedValue({ workspaceId: 'workspace-1' });
    prisma.workspaceMember.findFirst.mockResolvedValue({ id: 'new-member' });
    prisma.task.update.mockResolvedValue({
      ...task, assigneeId: 'new-member', assignee: { user: { id: 'new-user' } },
    });

    await service.update('editor', task.id, { assigneeId: 'new-member' });

    expect(prisma.notification.deleteMany).toHaveBeenCalledWith({ where: { taskId: task.id, kind: 'DEADLINE' } });
    expect(prisma.notification.create).toHaveBeenCalledWith({
      data: { taskId: task.id, recipientId: 'new-user', actorId: 'editor', kind: 'ASSIGNMENT' },
    });
    expect(prisma.taskEmail.updateMany).toHaveBeenCalledWith({
      where: { taskId: task.id, kind: 'ASSIGNMENT', status: 'PENDING' },
      data: { status: 'SKIPPED' },
    });
    expect(prisma.taskEmail.create).toHaveBeenCalledWith({
      data: { taskId: task.id, recipientId: 'new-user', kind: 'ASSIGNMENT' },
    });
  });

  it('keeps the current deadline reminder when editing only the title', async () => {
    const task = { id: 'task-1', status: 'TODO', dueDate: new Date('2027-01-01T00:00:00Z') };
    prisma.task.findFirst.mockResolvedValue(task);
    prisma.task.update.mockResolvedValue({ ...task, title: 'Updated title' });

    await service.update('editor', task.id, { title: 'Updated title' });

    expect(prisma.notification.deleteMany).not.toHaveBeenCalled();
    expect(prisma.notification.create).not.toHaveBeenCalled();
    expect(prisma.taskEmail.deleteMany).not.toHaveBeenCalled();
  });

  it('records workspace changes in the transaction and broadcasts after it commits', async () => {
    const task = { id: 'task', title: 'Review', status: 'TODO', projectId: 'project', project: { workspaceId: 'workspace' } };
    prisma.task.findFirst.mockResolvedValue(task);
    prisma.task.update.mockResolvedValue({ ...task, status: 'IN_PROGRESS' });
    prisma.$transaction.mockImplementationOnce(async (work) => {
      const result = await work(prisma);
      expect(prisma.workspaceAuditEntry.create).toHaveBeenCalledWith({ data: {
        workspaceId: 'workspace', actorId: 'editor', action: 'TASK_UPDATED', subject: 'Review', subjectId: 'task',
        details: { changes: [{ field: 'Status', from: 'TODO', to: 'IN_PROGRESS' }] },
      } });
      expect(realtime.publishTasks).not.toHaveBeenCalled();
      return result;
    });

    await service.updateStatus('editor', task.id, { status: 'IN_PROGRESS' });
    expect(realtime.publishTasks).toHaveBeenCalledWith('editor', 'workspace', 'project', ['task']);
  });

  it('reschedules the deadline email when a task is moved to another day', async () => {
    const deadline = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const task = { id: 'task-1', userId: 'editor', projectId: null, status: 'TODO', dueDate: null };
    prisma.task.findFirst.mockResolvedValue(task);
    prisma.task.update.mockResolvedValue({ ...task, dueDate: deadline });

    await service.update('editor', task.id, { dueDate: deadline.toISOString() });

    expect(prisma.taskEmail.deleteMany).toHaveBeenCalledWith({
      where: { taskId: task.id, kind: 'DEADLINE', status: { not: 'SENT' } },
    });
    expect(prisma.taskEmail.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        taskId: task.id, recipientId: 'editor', kind: 'DEADLINE', deadline,
        runAt: new Date(deadline.getTime() - 86_400_000),
      }),
    }));
    expect(prisma.dashboardRevision.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'editor' } }));
  });

  it('appends reviewed suggestions after existing checklist steps and skips duplicate titles', async () => {
    const task = { id: 'task-1', projectId: null, subtasks: [{ title: 'Prepare notes', position: 4 }] };
    prisma.task.findFirst.mockResolvedValue(task);
    prisma.task.update.mockResolvedValue(task);

    await service.update('editor', task.id, { subtaskTitles: [' prepare notes ', ' Review draft ', 'review draft', 'Publish'] });

    expect(prisma.task.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { subtasks: { create: [{ title: 'Review draft', position: 5 }, { title: 'Publish', position: 6 }] } },
    }));
  });

  it('keeps a local month-end deadline when the UTC date falls in the next month', async () => {
    const task = {
      id: 'task-1',
      userId: 'user-1',
      title: 'Monthly review',
      status: 'TODO',
      priority: 'HIGH',
      dueDate: new Date('2026-02-01T07:59:59Z'),
      recurrence: 'MONTHLY',
      recurrenceTimeZone: 'America/Los_Angeles',
      tags: [],
      subtasks: [{ title: 'Gather numbers', position: 0, isCompleted: true }],
    };
    prisma.task.findFirst.mockResolvedValue(task);
    prisma.task.update.mockResolvedValue({ ...task, status: 'DONE' });
    prisma.task.create.mockResolvedValue({
      id: 'task-2', userId: task.userId, projectId: null, status: 'TODO', dueDate: new Date('2026-03-01T07:59:59Z'),
    });

    await service.updateStatus('user-1', task.id, { status: 'DONE' });

    expect(prisma.task.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        dueDate: new Date('2026-03-01T07:59:59Z'),
        recurrenceDay: 31,
        subtasks: { create: [{ title: 'Gather numbers', position: 0 }] },
      }),
    });
    expect(prisma.task.update).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { id: task.id },
      data: { nextOccurrenceCreated: true },
    }));
  });

  it('does not generate another occurrence after reopening and recompleting a task', async () => {
    const task = {
      id: 'task-1', status: 'TODO', recurrence: 'DAILY', nextOccurrenceCreated: true,
    };
    prisma.task.findFirst.mockResolvedValue(task);
    prisma.task.update.mockResolvedValue({ ...task, status: 'DONE' });
    await service.updateStatus('user-1', task.id, { status: 'DONE' });
    expect(prisma.task.create).not.toHaveBeenCalled();
  });
});
