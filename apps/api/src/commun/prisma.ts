import { Prisma } from '@campusinfo/db';

/** Violation d'une contrainte d'unicité (P2002), par exemple un email déjà inscrit. */
export const estDoublon = (erreur: unknown): boolean =>
  erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002';

/** Code d'erreur Prisma connu (P2003 : clé étrangère, P2025 : ligne absente…), sinon undefined. */
export const codePrisma = (erreur: unknown): string | undefined =>
  erreur instanceof Prisma.PrismaClientKnownRequestError ? erreur.code : undefined;
