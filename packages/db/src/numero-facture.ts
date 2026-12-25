// Numéro de facture : FAC-<année>-<numéro sur 4 chiffres>, numéroté à partir de 1 chaque année, sans trou
// ni doublon : l'incrément est atomique et reste verrouillé jusqu'au commit de la transaction appelante.
import type { Prisma, PrismaClient } from './generated/prisma/client.ts';

type Client = PrismaClient | Prisma.TransactionClient;

export const prochainNumeroFacture = async (
  client: Client,
  date: Date = new Date(),
): Promise<string> => {
  const annee = date.getFullYear();
  const [ligne] = await client.$queryRaw<{ dernier: number }[]>`
    INSERT INTO "CompteurNumeroFacture" ("annee", "dernier") VALUES (${annee}, 1)
    ON CONFLICT ("annee") DO UPDATE SET "dernier" = "CompteurNumeroFacture"."dernier" + 1
    RETURNING "dernier"`;
  if (!ligne) throw new Error('Compteur de numéro de facture indisponible');
  return `FAC-${annee}-${String(ligne.dernier).padStart(4, '0')}`;
};
