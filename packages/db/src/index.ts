// Point d'entrée de @campusinfo/db, utilisé par apps/api et apps/worker.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';

export * from './generated/prisma/client.ts';

/** Options du client : adaptateur `pg`, obligatoire depuis Prisma 7. */
export const prismaClientOptions = (databaseUrl: string) => ({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

/** Crée un client Prisma. Chaque application garde une seule instance pour toute sa durée de vie. */
export const createPrismaClient = (databaseUrl: string): PrismaClient =>
  new PrismaClient(prismaClientOptions(databaseUrl));

export { prochaineReferenceDossier } from './reference-dossier.ts';
export { expirerDocuments } from './documents.ts';
export { prochainNumeroFacture } from './numero-facture.ts';
export { chargerDonneesRecu, type DonneesRecu } from './recu.ts';
export { DELAI_ACOMPTE_JOURS, type Relance, trouverRelances } from './relances.ts';
