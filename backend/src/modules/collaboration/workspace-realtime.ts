import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createAdapter } from '@socket.io/redis-adapter';
import { isUUID } from 'class-validator';
import Redis from 'ioredis';
import { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { PrismaService } from '../../prisma/prisma.service';

const workspaceRoom = (workspaceId: string) => `workspace:${workspaceId}`;
const personalRoom = (userId: string) => `personal:${userId}`;
const memberRoom = (workspaceId: string, userId: string) => `member:${workspaceId}:${userId}`;

function handshakeError(code: string) {
  return Object.assign(new Error(code), { data: { code } });
}

@Injectable()
export class WorkspaceRealtime implements OnModuleDestroy {
  private readonly logger = new Logger(WorkspaceRealtime.name);
  private server?: Server;
  private redis?: { publisher: Redis; subscriber: Redis };

  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  attach(httpServer: HttpServer, origins: string[]) {
    const server = new Server(httpServer, {
      path: '/api/socket.io',
      transports: ['websocket'],
      allowRequest: (request, next) => next(null, !request.headers.origin || origins.includes(request.headers.origin)),
    });
    this.server = server;
    const distributed = this.config.get('VERCEL') === '1' || this.config.get('SOCKET_REDIS_ADAPTER') === 'true';
    if (distributed) this.attachRedis(server);
    server.use(async (socket, next) => {
      if (distributed && !this.redisReady()) return next(handshakeError('TRY_AGAIN'));
      const token = socket.request.headers.cookie?.match(/(?:^|;\s*)access_token=([\w.-]+)/)?.[1];
      let session: { sub: string; exp: number };
      try {
        session = await this.jwt.verifyAsync(token ?? '');
        if (!isUUID(session.sub) || !Number.isFinite(session.exp)) throw new Error('Invalid session');
      } catch {
        return next(handshakeError('AUTH_REQUIRED'));
      }
      const workspaceId = socket.handshake.auth.workspaceId as unknown;
      try {
        if (workspaceId !== undefined) {
          const member = typeof workspaceId === 'string' && isUUID(workspaceId)
            && await this.prisma.workspaceMember.findUnique({
              where: { workspaceId_userId: { workspaceId, userId: session.sub } }, select: { id: true },
            });
          if (!member) return next(handshakeError('WORKSPACE_UNAVAILABLE'));
        } else if (!await this.prisma.user.findUnique({ where: { id: session.sub }, select: { id: true } })) {
          return next(handshakeError('AUTH_REQUIRED'));
        }
      } catch {
        return next(handshakeError('TRY_AGAIN'));
      }
      socket.data = { ...session, workspaceId };
      next();
    });
    server.on('connection', async (socket) => {
      const { sub, exp, workspaceId } = socket.data as { sub: string; exp: number; workspaceId?: string };
      if (distributed && !this.redisReady()) return socket.disconnect();
      const ttl = exp * 1000 - Date.now();
      if (ttl <= 0) return socket.disconnect();
      const expiry = setTimeout(() => socket.disconnect(), Math.min(ttl, 2_147_483_647));
      socket.once('disconnect', () => clearTimeout(expiry));
      if (workspaceId) {
        await socket.join(memberRoom(workspaceId, sub));
        // Join the revocation room first, then recheck access in case removal raced the handshake.
        const member = await this.prisma.workspaceMember.findUnique({
          where: { workspaceId_userId: { workspaceId, userId: sub } }, select: { id: true },
        }).catch(() => null);
        if (!member) return socket.disconnect();
        if (socket.connected) await socket.join(workspaceRoom(workspaceId));
      } else {
        await socket.join(personalRoom(sub));
      }
      socket.emit('ready');
    });
  }

  publishWorkspace(workspaceId: string, projectMetadataChanged: boolean) {
    if (this.redis && !this.redisReady()) return;
    this.server?.to(workspaceRoom(workspaceId)).emit('workspace:changed', { projectMetadataChanged });
  }

  publishTasks(userId: string, workspaceId: string | undefined, projectId: string | null, taskIds: string[]) {
    if (this.redis && !this.redisReady()) return;
    const room = workspaceId ? workspaceRoom(workspaceId) : personalRoom(userId);
    this.server?.to(room).emit('tasks:changed', { projectId, taskIds });
  }

  revoke(workspaceId: string, userId: string) {
    if (this.redis && !this.redisReady()) return;
    const sockets = this.server?.in(memberRoom(workspaceId, userId));
    sockets?.emit('workspace:revoked');
    sockets?.disconnectSockets();
  }

  onModuleDestroy() {
    this.server?.local.disconnectSockets(true);
    this.server?.engine.close();
    this.redis?.publisher.disconnect();
    this.redis?.subscriber.disconnect();
  }

  private redisReady() {
    return this.redis?.publisher.status === 'ready' && this.redis.subscriber.status === 'ready';
  }

  private attachRedis(server: Server) {
    const url = this.config.get<string>('REDIS_URL');
    if (!url) return;
    const publisher = new Redis(url, { connectTimeout: 1_000 });
    const subscriber = publisher.duplicate();
    this.redis = { publisher, subscriber };
    const project = this.config.get<string>('VERCEL_PROJECT_ID') || 'local';
    const environment = this.config.get<string>('VERCEL_ENV') || 'development';
    const branch = environment === 'preview' ? this.config.get<string>('VERCEL_GIT_COMMIT_REF') || 'preview' : environment;
    let adapterAttached = false;
    let rejectedCredentials = false;

    // The adapter subscribes immediately. Wait until both connections have authenticated.
    const attachAdapter = () => {
      if (adapterAttached || !this.redisReady()) return;
      server.adapter(createAdapter(publisher, subscriber, {
        key: `taskflow:socket:${project}:${branch}`,
        publishOnSpecificResponseChannel: true,
      }));
      adapterAttached = true;
    };

    for (const client of [publisher, subscriber]) {
      client.on('ready', attachAdapter);
      client.on('error', (error: Error) => {
        if (rejectedCredentials || !/^(WRONGPASS|NOAUTH)\b/.test(error.message)) return;
        rejectedCredentials = true;
        this.logger.warn('Redis rejected authentication. Check REDIS_URL to enable realtime updates.');
        publisher.disconnect();
        subscriber.disconnect();
      });
      client.on('close', () => server.local.disconnectSockets(true));
    }
  }
}
