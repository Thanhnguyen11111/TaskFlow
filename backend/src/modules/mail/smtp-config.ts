import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';

export function httpUrl(value?: string): URL | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url;
  } catch {
    return undefined;
  }
}

export function appPublicUrl(config: ConfigService) {
  const configuredUrl = httpUrl(config.get<string>('APP_PUBLIC_URL'));
  if (configuredUrl || config.get('VERCEL') !== '1') return configuredUrl;
  const defaultHost = config.get<string>('VERCEL_URL');
  const host = config.get('VERCEL_ENV') === 'preview'
    ? defaultHost
    : config.get<string>('VERCEL_PROJECT_PRODUCTION_URL') || defaultHost;
  return host ? httpUrl(`https://${host}`) : undefined;
}

export function smtpConfig(config: ConfigService) {
  const publicUrl = appPublicUrl(config);
  const from = config.get<string>('SMTP_FROM')?.trim();
  const host = config.get<string>('SMTP_HOST')?.trim();
  const port = Number(config.get<string>('SMTP_PORT') || '587');
  const user = config.get<string>('SMTP_USER')?.trim();
  const pass = config.get<string>('SMTP_PASS');
  if (!publicUrl || !from || !host || !Number.isInteger(port) || port < 1 || port > 65535 || !!user !== !!pass) return;

  const secure = config.get<string>('SMTP_SECURE') === 'true' || port === 465;
  const tls = config.get<string>('SMTP_REQUIRE_TLS');
  const requireTLS = tls ? tls === 'true' : Boolean(user) || config.get('NODE_ENV') === 'production';
  const transport = createTransport({
    host, port, secure,
    requireTLS: !secure && requireTLS,
    auth: user && pass ? { user, pass } : undefined,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
  });
  return { publicUrl, from, transport };
}
