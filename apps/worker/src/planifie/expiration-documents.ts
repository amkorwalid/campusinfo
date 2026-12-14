import { expirerDocuments, type PrismaClient } from '@campusinfo/db';

/** Tâche quotidienne : les documents validés dont la date d'expiration est passée deviennent EXPIRE. */
export const traiterExpirationDocuments = async (
  prisma: PrismaClient,
  maintenant: Date = new Date(),
): Promise<{ expires: number }> => ({ expires: await expirerDocuments(prisma, maintenant) });
