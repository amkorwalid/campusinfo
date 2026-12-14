import type { Role } from '@campusinfo/shared';
import type { Request } from 'express';

/** Utilisateur authentifié par son jeton d'accès. */
export interface UtilisateurConnecte {
  id: string;
  role: Role;
}

export type RequeteApi = Request & { utilisateur?: UtilisateurConnecte };
