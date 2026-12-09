import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

export async function reviseDashboard(db: Prisma.TransactionClient, userId: string) {
  const revision = randomUUID();
  await db.dashboardRevision.upsert({ where: { userId }, create: { userId, revision }, update: { revision } });
}
