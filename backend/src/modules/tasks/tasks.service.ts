import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { QueryTaskDto } from './dto/query-task.dto';
import { CreateSubtaskDto } from './dto/create-subtask.dto';
import { UpdateSubtaskDto } from './dto/update-subtask.dto';
import { Prisma } from '@prisma/client';

const TASK_INCLUDE = {
  tags: true,
  subtasks: {
    orderBy: { position: 'asc' as const },
  },
};

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, createTaskDto: CreateTaskDto) {
    const { tagIds, ...data } = createTaskDto;

    if (tagIds && tagIds.length > 0) {
      await this.validateUserTags(userId, tagIds);
    }

    return this.prisma.task.create({
      data: {
        title: data.title.trim(),
        description: data.description?.trim() || null,
        status: data.status,
        priority: data.priority,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        userId,
        ...(tagIds && tagIds.length > 0 && {
          tags: {
            connect: tagIds.map((id) => ({ id })),
          },
        }),
      },
      include: TASK_INCLUDE,
    });
  }

  async findAll(userId: string, query: QueryTaskDto) {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      priority,
      tagId,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const where: Prisma.TaskWhereInput = {
      userId,
      ...(search && {
        title: {
          contains: search,
        },
      }),
      ...(status && { status }),
      ...(priority && { priority }),
      ...(tagId && {
        tags: {
          some: { id: tagId },
        },
      }),
    };

    const skip = (page - 1) * limit;

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          [sortBy]: sortOrder,
        },
        include: TASK_INCLUDE,
      }),
      this.prisma.task.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: tasks,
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
    const task = await this.prisma.task.findFirst({
      where: {
        id,
        userId,
      },
      include: TASK_INCLUDE,
    });

    if (!task) {
      throw new NotFoundException(`Task with ID "${id}" not found`);
    }

    return task;
  }

  async update(userId: string, id: string, updateTaskDto: UpdateTaskDto) {
    await this.findOne(userId, id);

    const { tagIds, ...updateFields } = updateTaskDto;
    const data: Prisma.TaskUpdateInput = {};

    if (updateFields.title !== undefined) {
      data.title = updateFields.title.trim();
    }
    if (updateFields.description !== undefined) {
      data.description = updateFields.description ? updateFields.description.trim() : null;
    }
    if (updateFields.status !== undefined) {
      data.status = updateFields.status;
    }
    if (updateFields.priority !== undefined) {
      data.priority = updateFields.priority;
    }
    if (updateFields.dueDate !== undefined) {
      data.dueDate = updateFields.dueDate ? new Date(updateFields.dueDate) : null;
    }
    if (tagIds !== undefined) {
      if (tagIds.length > 0) {
        await this.validateUserTags(userId, tagIds);
      }
      data.tags = {
        set: tagIds.map((tagId) => ({ id: tagId })),
      };
    }

    return this.prisma.task.update({
      where: { id },
      data,
      include: TASK_INCLUDE,
    });
  }

  async updateStatus(userId: string, id: string, updateStatusDto: UpdateTaskStatusDto) {
    await this.findOne(userId, id);

    return this.prisma.task.update({
      where: { id },
      data: {
        status: updateStatusDto.status,
      },
      include: TASK_INCLUDE,
    });
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id);

    await this.prisma.task.delete({
      where: { id },
    });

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
    await this.findOne(userId, taskId);

    const count = await this.prisma.subtask.count({
      where: { taskId },
    });

    return this.prisma.subtask.create({
      data: {
        title: createSubtaskDto.title.trim(),
        position: count,
        taskId,
      },
    });
  }

  async updateSubtask(
    userId: string,
    taskId: string,
    subtaskId: string,
    updateSubtaskDto: UpdateSubtaskDto,
  ) {
    await this.findOne(userId, taskId);

    const existing = await this.prisma.subtask.findFirst({
      where: { id: subtaskId, taskId },
    });
    if (!existing) {
      throw new NotFoundException(`Subtask with ID "${subtaskId}" not found`);
    }

    return this.prisma.subtask.update({
      where: { id: subtaskId },
      data: {
        ...(updateSubtaskDto.title !== undefined && {
          title: updateSubtaskDto.title.trim(),
        }),
        ...(updateSubtaskDto.isCompleted !== undefined && {
          isCompleted: updateSubtaskDto.isCompleted,
        }),
      },
    });
  }

  async removeSubtask(userId: string, taskId: string, subtaskId: string) {
    await this.findOne(userId, taskId);

    const existing = await this.prisma.subtask.findFirst({
      where: { id: subtaskId, taskId },
    });
    if (!existing) {
      throw new NotFoundException(`Subtask with ID "${subtaskId}" not found`);
    }

    await this.prisma.subtask.delete({
      where: { id: subtaskId },
    });

    return {
      message: 'Subtask deleted successfully',
      id: subtaskId,
    };
  }

  private async validateUserTags(
    userId: string,
    tagIds: string[],
  ): Promise<void> {
    const uniqueTagIds = [...new Set(tagIds)];
    const validCount = await this.prisma.tag.count({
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
