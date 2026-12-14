import { createHash, randomBytes } from 'node:crypto';

/** Jeton aléatoire de 256 bits, utilisable tel quel dans une URL. */
export const genererJeton = (): string => randomBytes(32).toString('base64url');

/** Empreinte SHA-256 stockée en base à la place du jeton (ou d'une clé de limite : email, IP). */
export const empreinte = (valeur: string): string =>
  createHash('sha256').update(valeur).digest('hex');
