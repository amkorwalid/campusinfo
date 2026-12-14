// Référence lisible d'un dossier : CI-<année>-<numéro sur 4 chiffres>, numérotée à partir de 1 chaque année.
import type { Prisma, PrismaClient } from './generated/prisma/client.ts';

type Client = PrismaClient | Prisma.TransactionClient;

/**
 * Attribue la prochaine référence de l'année de `date`. L'incrément est atomique (INSERT … ON CONFLICT) :
 * appelé dans une transaction, la ligne du compteur reste verrouillée jusqu'au commit, donc deux
 * inscriptions simultanées ne reçoivent jamais la même référence.
 */
export const prochaineReferenceDossier = async (
  client: Client,
  date: Date = new Date(),
): Promise<string> => {
  const annee = date.getFullYear();
  const [ligne] = await client.$queryRaw<{ dernier: number }[]>`
    INSERT INTO "CompteurReferenceDossier" ("annee", "dernier") VALUES (${annee}, 1)
    ON CONFLICT ("annee") DO UPDATE SET "dernier" = "CompteurReferenceDossier"."dernier" + 1
    RETURNING "dernier"`;
  if (!ligne) throw new Error('Compteur de référence de dossier indisponible');
  return `CI-${annee}-${String(ligne.dernier).padStart(4, '0')}`;
};
