import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('TasksService', () => {
  let service: TasksService;
  let prisma: {
    task: {
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    tag: {
      count: jest.Mock;
    };
    subtask: {
      count: jest.Mock;
      create: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      task: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      tag: {
        count: jest.fn(),
      },
      subtask: {
        count: jest.fn(),
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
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
    prisma.subtask.count.mockResolvedValue(0);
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
  });
});
