import type { Prisma, PrismaClient } from './generated/prisma/client.ts';

type Client = PrismaClient | Prisma.TransactionClient;

/**
 * Tâche quotidienne : passe à EXPIRE les documents VALIDE dont la date d'expiration est dépassée
 * (le jour même, le document est encore valable). Ne touche que la dernière version de chaque
 * document : une version plus ancienne, remplacée depuis, n'a plus à expirer.
 * Renvoie le nombre de documents passés à EXPIRE.
 */
export const expirerDocuments = async (
  client: Client,
  maintenant: Date = new Date(),
): Promise<number> => {
  const aujourdhui = maintenant.toISOString().slice(0, 10);
  return client.$executeRaw`
    UPDATE "Document" d SET "statut" = 'EXPIRE'
    WHERE d."statut" = 'VALIDE'
      AND d."dateExpiration" IS NOT NULL
      AND d."dateExpiration" < ${aujourdhui}::date
      AND NOT EXISTS (SELECT 1 FROM "Document" s WHERE s."versionPrecedenteId" = d."id")`;
};
