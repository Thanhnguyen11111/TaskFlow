import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma, User } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async findById(
    id: string,
  ): Promise<Omit<User, 'password' | 'hashedRefreshToken'> | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });
    if (!user) return null;
    const { password, hashedRefreshToken, ...result } = user;
    return result;
  }

  async findByIdRaw(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async updateRefreshToken(
    userId: string,
    hashedRefreshToken: string | null,
  ): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { hashedRefreshToken },
    });
  }

  async create(data: Prisma.UserCreateInput): Promise<User> {
    return this.prisma.user.create({
      data,
    });
  }

  async updateName(id: string, name: string) {
    return this.prisma.user.update({
      where: { id },
      data: { name },
      select: { id: true, name: true, email: true, createdAt: true, updatedAt: true },
    });
  }

  async changePassword(id: string, previousHash: string, password: string) {
    return this.prisma.user.updateMany({
      where: { id, password: previousHash },
      data: { password, hashedRefreshToken: null },
    });
  }
}
