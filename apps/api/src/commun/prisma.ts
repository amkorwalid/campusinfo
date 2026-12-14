import { Prisma } from '@campusinfo/db';

/** Violation d'une contrainte d'unicité (P2002), par exemple un email déjà inscrit. */
export const estDoublon = (erreur: unknown): boolean =>
  erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002';
