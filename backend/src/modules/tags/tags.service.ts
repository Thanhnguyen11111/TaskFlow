import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { serializableTransaction } from '../../prisma/serializable-transaction';
import { reviseDashboard } from '../dashboard/dashboard-revision';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';

@Injectable()
export class TagsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, createTagDto: CreateTagDto) {
    const tagName = createTagDto.name.trim();

    const existing = await this.prisma.tag.findUnique({
      where: {
        userId_name: {
          userId,
          name: tagName,
        },
      },
    });

    if (existing) {
      throw new ConflictException(`Tag "${tagName}" already exists`);
    }

    return serializableTransaction(this.prisma, async (db) => {
      const tag = await db.tag.create({ data: { name: tagName, color: createTagDto.color || '#6366f1', userId } });
      await reviseDashboard(db, userId);
      return tag;
    });
  }

  async findAll(userId: string) {
    return this.prisma.tag.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { tasks: true },
        },
      },
    });
  }

  async update(userId: string, id: string, updateTagDto: UpdateTagDto) {
    const existing = await this.prisma.tag.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException(`Tag with ID "${id}" not found`);
    }

    const nextName = updateTagDto.name?.trim();
    if (nextName && nextName !== existing.name) {
      const duplicate = await this.prisma.tag.findUnique({
        where: {
          userId_name: {
            userId,
            name: nextName,
          },
        },
      });
      if (duplicate) {
        throw new ConflictException(`Tag "${nextName}" already exists`);
      }
    }

    return serializableTransaction(this.prisma, async (db) => {
      const tag = await db.tag.update({
        where: { id },
        data: {
          ...(nextName && { name: nextName }),
          ...(updateTagDto.color && { color: updateTagDto.color }),
        },
        include: { _count: { select: { tasks: true } } },
      });
      await reviseDashboard(db, userId);
      return tag;
    });
  }

  async remove(userId: string, id: string) {
    const tag = await this.prisma.tag.findFirst({
      where: { id, userId },
    });

    if (!tag) {
      throw new NotFoundException(`Tag with ID "${id}" not found`);
    }

    await serializableTransaction(this.prisma, async (db) => {
      await db.tag.delete({ where: { id } });
      await reviseDashboard(db, userId);
    });

    return {
      message: 'Tag deleted successfully',
      id,
    };
  }
}
