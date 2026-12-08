import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';

type Delivery = 'sent' | 'not-configured' | 'failed';

function httpUrl(value?: string): URL | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url;
  } catch {
    return undefined;
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!);
}

@Injectable()
export class WorkspaceInviteMailer {
  private readonly logger = new Logger(WorkspaceInviteMailer.name);
  private readonly linkBase: URL | string;
  private readonly from: string | undefined;
  private readonly transport: Transporter | undefined;

  constructor(config: ConfigService) {
    const publicUrl = httpUrl(config.get<string>('APP_PUBLIC_URL'));
    this.linkBase = publicUrl ?? httpUrl(config.get<string>('CORS_ORIGIN')) ?? 'http://localhost:3000';
    this.from = config.get<string>('SMTP_FROM')?.trim();
    const host = config.get<string>('SMTP_HOST')?.trim();
    const port = Number(config.get<string>('SMTP_PORT') || '587');
    const user = config.get<string>('SMTP_USER')?.trim();
    const pass = config.get<string>('SMTP_PASS');
    if (!publicUrl || !this.from || !host || !Number.isInteger(port) || port < 1 || port > 65535 || !!user !== !!pass) return;

    const secure = config.get<string>('SMTP_SECURE') === 'true' || port === 465;
    const tls = config.get<string>('SMTP_REQUIRE_TLS');
    const requireTLS = tls ? tls === 'true' : Boolean(user) || config.get('NODE_ENV') === 'production';
    this.transport = createTransport({
      host, port, secure,
      requireTLS: !secure && requireTLS,
      auth: user && pass ? { user, pass } : undefined,
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 10_000,
    });
  }

  link(code: string) {
    const url = new URL('/accept-invite', this.linkBase);
    url.hash = `invite=${code}`;
    return url.href;
  }

  async send(email: string, workspaceName: string, link: string): Promise<Delivery> {
    if (!this.transport || !this.from) return 'not-configured';

    try {
      const safeName = escapeHtml(workspaceName);
      const safeEmail = escapeHtml(email);
      const info = await this.transport.sendMail({
        from: this.from,
        to: { name: '', address: email },
        subject: "You're invited to a TaskFlow workspace",
        text: `You've been invited to join ${workspaceName} on TaskFlow.\n\nJoin workspace: ${link}\n\nSign in or create an account with ${email}. This invitation expires in 7 days.`,
        html: `<p>You've been invited to join <strong>${safeName}</strong> on TaskFlow.</p>
          <p><a href="${escapeHtml(link)}">Join workspace</a></p>
          <p>Sign in or create an account with <strong>${safeEmail}</strong>. This invitation expires in 7 days.</p>`,
      });
      if (info.accepted?.length) return 'sent';
    } catch {
      this.logger.warn('SMTP delivery failed for a workspace invitation');
    }
    return 'failed';
  }
}
