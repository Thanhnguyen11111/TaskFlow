import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { DelayedError, Job, Queue, RedisOptions, Worker } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { smtpConfig } from './smtp-config';
import { DEADLINE_NOTICE_MS, deadlineEmail } from './task-email-events';

const QUEUE_NAME = 'task-emails';
const RELAY_INTERVAL_MS = 10_000;
const LOOKAHEAD_MS = 60_000;
const LEASE_MS = 120_000;
const BATCH_SIZE = 100;

type EmailJob = { emailId: string };

const emailInclude = {
  recipient: { select: { email: true } },
  task: { select: {
    id: true, title: true, status: true, userId: true, dueDate: true,
    project: { select: { id: true, name: true, workspaceId: true } },
    assignee: { select: { userId: true, workspaceId: true } },
  } },
} satisfies Prisma.TaskEmailInclude;

type EmailToSend = Prisma.TaskEmailGetPayload<{ include: typeof emailInclude }>;

function redisConnection(value: string): RedisOptions {
  const url = new URL(value);
  const db = url.pathname === '' || url.pathname === '/' ? 0 : Number(url.pathname.slice(1));
  if (!['redis:', 'rediss:'].includes(url.protocol) || !url.hostname || !Number.isInteger(db) || db < 0) {
    throw new Error('REDIS_URL must be a redis:// or rediss:// URL');
  }
  return {
    host: url.hostname.replace(/^\[|\]$/g, ''),
    port: Number(url.port || 6379),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db,
    tls: url.protocol === 'rediss:' ? {} : undefined,
  };
}

@Injectable()
export class TaskEmailWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(TaskEmailWorker.name);
  private readonly smtp: ReturnType<typeof smtpConfig>;
  private queue?: Queue<Job<EmailJob>>;
  private worker?: Worker<EmailJob>;
  private timer?: NodeJS.Timeout;
  private publishing = false;
  private reportedError = false;
  private stopping = false;

  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {
    this.smtp = smtpConfig(config);
  }

  onApplicationBootstrap() {
    if (this.config.get('VERCEL') === '1' && this.config.get('TASKFLOW_PROCESS') !== 'mail-worker') return;
    const redisUrl = this.config.get<string>('REDIS_URL');
    if (!redisUrl || !this.smtp) {
      this.logger.log('Task email worker is idle until Redis and SMTP are configured');
      return;
    }

    const connection = redisConnection(redisUrl);
    this.queue = new Queue<Job<EmailJob>>(QUEUE_NAME, {
      connection: { ...connection, maxRetriesPerRequest: 1, enableOfflineQueue: false },
    });
    this.worker = new Worker<EmailJob>(QUEUE_NAME, (job, token) => this.deliver(job, token), {
      connection: { ...connection, maxRetriesPerRequest: null },
      concurrency: 4,
    });
    this.queue.on('error', () => this.reportQueueError());
    this.worker.on('error', () => this.reportQueueError());
    this.worker.on('failed', (job) => {
      if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
        this.logger.warn(`Task email job ${job.id} exhausted its attempts`);
      }
    });
    this.timer = setInterval(() => void this.publish(), RELAY_INTERVAL_MS);
    void this.publish();
  }

  async onModuleDestroy() {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    await Promise.all([this.queue?.close(), this.worker?.close()]);
  }

  private reportQueueError() {
    if (this.reportedError || this.stopping) return;
    this.reportedError = true;
    this.logger.warn('Task email queue is unavailable. Pending emails will be checked again.');
  }

  private async publish() {
    if (!this.queue || this.publishing || this.stopping) return;
    this.publishing = true;
    const now = new Date();
    const horizon = new Date(now.getTime() + LOOKAHEAD_MS);
    try {
      await this.collectExistingDeadlines(now, horizon);
      const pending = await this.prisma.taskEmail.findMany({
        where: { status: 'PENDING', runAt: { lte: horizon } },
        orderBy: [{ runAt: 'asc' }, { id: 'asc' }],
        take: BATCH_SIZE,
        select: { id: true, runAt: true },
      });
      if (pending.length && !this.stopping) {
        await this.queue.addBulk(pending.map(({ id, runAt }) => ({
          name: 'deliver',
          data: { emailId: id },
          opts: {
            jobId: id,
            delay: Math.max(0, runAt.getTime() - Date.now()),
            attempts: 5,
            backoff: { type: 'exponential', delay: 10_000 },
            removeOnComplete: { age: 86_400, count: 1000 },
            removeOnFail: { age: 604_800, count: 1000 },
          },
        })));
      }
      this.reportedError = false;
    } catch {
      this.reportQueueError();
    } finally {
      this.publishing = false;
    }
  }

  private async collectExistingDeadlines(now: Date, horizon: Date) {
    const tasks = await this.prisma.task.findMany({
      where: {
        status: { not: 'DONE' },
        dueDate: { gt: now, lte: new Date(horizon.getTime() + DEADLINE_NOTICE_MS) },
        OR: [{ projectId: null }, { assigneeId: { not: null } }],
        emails: { none: { kind: 'DEADLINE' } },
      },
      orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
      take: BATCH_SIZE,
      select: {
        id: true, userId: true, projectId: true, status: true, dueDate: true,
        assignee: { select: { user: { select: { id: true } } } },
      },
    });
    const emails = tasks.flatMap((task) => deadlineEmail(task, now) ?? []);
    if (emails.length) await this.prisma.taskEmail.createMany({ data: emails, skipDuplicates: true });
  }

  private async deliver(job: Job<EmailJob>, token?: string) {
    const id = job.data.emailId;
    const pending = { id, status: 'PENDING' as const };
    const existing = await this.prisma.taskEmail.findFirst({
      where: pending,
      select: { runAt: true, leaseUntil: true },
    });
    if (!existing) return;
    const now = new Date();
    const readyAt = Math.max(existing.runAt.getTime(), existing.leaseUntil?.getTime() ?? 0);
    if (readyAt > now.getTime()) {
      await job.moveToDelayed(readyAt, token);
      throw new DelayedError();
    }
    const leaseUntil = new Date(now.getTime() + LEASE_MS);
    const claimed = await this.prisma.taskEmail.updateMany({
      where: { ...pending, OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] },
      data: { leaseUntil },
    });
    if (!claimed.count) {
      await job.moveToDelayed(Date.now() + RELAY_INTERVAL_MS, token);
      throw new DelayedError();
    }

    const claim = { ...pending, leaseUntil };
    try {
      const email = await this.prisma.taskEmail.findFirst({ where: claim, include: emailInclude });
      if (!email) return;
      if (!this.isCurrent(email)) {
        await this.prisma.taskEmail.updateMany({ where: claim, data: { status: 'SKIPPED', leaseUntil: null } });
        return;
      }
      await this.send(email);
      await this.prisma.taskEmail.updateMany({
        where: claim, data: { status: 'SENT', sentAt: new Date(), leaseUntil: null },
      });
    } catch (error) {
      const lastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      await this.prisma.taskEmail.updateMany({
        where: claim, data: { status: lastAttempt ? 'FAILED' : 'PENDING', leaseUntil: null },
      });
      throw error;
    }
  }

  private isCurrent({ task, recipientId, kind, deadline }: EmailToSend) {
    const currentRecipient = task.project
      ? task.assignee?.workspaceId === task.project.workspaceId ? task.assignee.userId : undefined
      : task.userId;
    if (currentRecipient !== recipientId) return false;
    if (kind === 'ASSIGNMENT') return !!task.project;
    return task.status !== 'DONE' && !!deadline && deadline.getTime() === task.dueDate?.getTime()
      && deadline.getTime() > Date.now();
  }

  private async send(email: EmailToSend) {
    if (!this.smtp) throw new Error('SMTP is unavailable');
    const project = email.task.project;
    const path = project ? `/workspaces/${project.workspaceId}/projects/${project.id}` : '/tasks';
    const link = new URL(path, this.smtp.publicUrl);
    link.searchParams.set('task', email.task.id);
    const assigned = email.kind === 'ASSIGNMENT';
    const due = email.deadline ?? email.task.dueDate;
    const text = [
      assigned ? 'You were assigned a task in TaskFlow.' : 'A TaskFlow task is due within 24 hours.',
      '',
      email.task.title,
      project ? `Project: ${project.name}` : 'Personal task',
      ...(due ? [`Deadline (UTC): ${due.toISOString()}`] : []),
      '',
      `Open task: ${link.href}`,
    ].join('\n');
    const delivery = await this.smtp.transport.sendMail({
      from: this.smtp.from,
      to: { name: '', address: email.recipient.email },
      subject: assigned ? 'TaskFlow: Task assigned to you' : 'TaskFlow: Deadline reminder',
      messageId: `<task-email-${email.id}@${this.smtp.publicUrl.hostname}>`,
      text,
    }).catch(() => { throw new Error('SMTP delivery failed'); });
    if (!delivery.accepted?.length) throw new Error('SMTP did not accept the task email');
  }
}
