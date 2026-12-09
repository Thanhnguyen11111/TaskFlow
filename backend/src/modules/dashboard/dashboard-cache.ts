import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardCache implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DashboardCache.name);
  private readonly pending = new Map<string, Promise<unknown>>();
  private redis?: Redis;

  constructor(private readonly config: ConfigService, private readonly prisma: PrismaService) {}

  onModuleInit() {
    const url = this.config.get<string>('REDIS_URL');
    if (!url) return;
    try {
      if (!['redis:', 'rediss:'].includes(new URL(url).protocol)) throw new Error('Invalid Redis protocol');
      const redis = new Redis(url, {
        lazyConnect: true,
        enableOfflineQueue: false,
        maxRetriesPerRequest: 0,
        connectTimeout: 1_000,
        commandTimeout: 250,
        retryStrategy: (attempt) => Math.min(attempt * 500, 5_000),
      });
      this.redis = redis;
      redis.on('error', () => { /* Cache misses fall back to MySQL. */ });
      void redis.connect().catch(() => {});
    } catch {
      this.logger.warn('Invalid REDIS_URL. Dashboard cache is disabled.');
    }
  }

  onModuleDestroy() {
    this.redis?.disconnect();
  }

  async remember<T>(userId: string, variant: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
    const redis = this.redis;
    if (redis?.status !== 'ready') return load();

    const version = await this.prisma.dashboardRevision.findUnique({ where: { userId }, select: { revision: true } });
    const key = `taskflow:dashboard:v1:${userId}:${version?.revision ?? 'initial'}:${variant}`;
    const running = this.pending.get(key) as Promise<T> | undefined;
    if (running) return running;
    const request = this.loadOrRead(redis, key, ttlSeconds, load);
    this.pending.set(key, request);
    try {
      return await request;
    } finally {
      this.pending.delete(key);
    }
  }

  private async loadOrRead<T>(redis: Redis, key: string, ttlSeconds: number, load: () => Promise<T>) {
    try {
      const stored = await redis.get(key);
      if (stored !== null) return JSON.parse(stored) as T;
    } catch {
      return load();
    }
    const result = await load();
    await redis.set(key, JSON.stringify(result), 'EX', ttlSeconds).catch(() => {});
    return result;
  }
}
