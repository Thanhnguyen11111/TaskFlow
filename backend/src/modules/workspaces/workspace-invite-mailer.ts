import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { httpUrl, smtpConfig } from '../mail/smtp-config';

type Delivery = 'sent' | 'not-configured' | 'failed';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!);
}

@Injectable()
export class WorkspaceInviteMailer {
  private readonly logger = new Logger(WorkspaceInviteMailer.name);
  private readonly linkBase: URL | string;
  private readonly smtp: ReturnType<typeof smtpConfig>;

  constructor(config: ConfigService) {
    this.smtp = smtpConfig(config);
    this.linkBase = httpUrl(config.get<string>('APP_PUBLIC_URL'))
      ?? httpUrl(config.get<string>('CORS_ORIGIN')) ?? 'http://localhost:3000';
  }

  link(code: string) {
    const url = new URL('/accept-invite', this.linkBase);
    url.hash = `invite=${code}`;
    return url.href;
  }

  async send(email: string, workspaceName: string, link: string): Promise<Delivery> {
    if (!this.smtp) return 'not-configured';

    try {
      const safeName = escapeHtml(workspaceName);
      const safeEmail = escapeHtml(email);
      const info = await this.smtp.transport.sendMail({
        from: this.smtp.from,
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
