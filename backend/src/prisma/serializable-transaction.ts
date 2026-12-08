import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';

export async function serializableTransaction<T>(
  prisma: PrismaService,
  work: (db: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 20_000,
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034' || attempt === 3) {
        throw error;
      }
    }
  }
}
