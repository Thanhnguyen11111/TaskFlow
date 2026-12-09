import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { isUUID } from 'class-validator';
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
  private server?: Server;

  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  attach(httpServer: HttpServer, origin: string) {
    const server = new Server(httpServer, {
      path: '/api/socket.io',
      transports: ['websocket'],
      allowRequest: (request, next) => next(null, !request.headers.origin || request.headers.origin === origin),
    });
    this.server = server;
    server.use(async (socket, next) => {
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
    this.server?.to(workspaceRoom(workspaceId)).emit('workspace:changed', { projectMetadataChanged });
  }

  publishTasks(userId: string, workspaceId: string | undefined, projectId: string | null, taskIds: string[]) {
    const room = workspaceId ? workspaceRoom(workspaceId) : personalRoom(userId);
    this.server?.to(room).emit('tasks:changed', { projectId, taskIds });
  }

  revoke(workspaceId: string, userId: string) {
    const sockets = this.server?.in(memberRoom(workspaceId, userId));
    sockets?.emit('workspace:revoked');
    sockets?.disconnectSockets();
  }

  onModuleDestroy() {
    this.server?.disconnectSockets(true);
    this.server?.engine.close();
  }
}
