import { hash, verify } from '@node-rs/argon2';
import { z } from 'zod';
import { genererJeton } from './jetons.ts';

/** Longueur minimale recommandée ; le maximum évite de faire hacher des mégaoctets à Argon2. */
export const schemaMotDePasse = z.string().min(12).max(128);

/** Argon2id (algorithme par défaut de @node-rs/argon2), paramètres par défaut de la bibliothèque. */
export const hacherMotDePasse = (motDePasse: string): Promise<string> => hash(motDePasse);

export const verifierMotDePasse = async (
  empreinte: string,
  motDePasse: string,
): Promise<boolean> => {
  try {
    return await verify(empreinte, motDePasse);
  } catch {
    return false; // empreinte mal formée
  }
};

/** Empreinte d'un mot de passe que personne ne connaît : compte de l'équipe pas encore activé. */
export const empreinteInutilisable = (): Promise<string> => hash(genererJeton());

let empreinteFactice: Promise<string> | undefined;

/**
 * Vérifie un mot de passe contre une empreinte factice quand l'email est inconnu : la réponse prend
 * le même temps qu'avec un vrai compte, ce qui ne révèle pas si l'email est inscrit.
 */
export const verifierPourRien = async (motDePasse: string): Promise<false> => {
  empreinteFactice ??= hash(genererJeton());
  await verifierMotDePasse(await empreinteFactice, motDePasse);
  return false;
};
