import type { Role } from '@campusinfo/shared';
import {
  createParamDecorator,
  type ExecutionContext,
  InternalServerErrorException,
  SetMetadata,
} from '@nestjs/common';
import type { RequeteApi, UtilisateurConnecte } from './types.ts';

export const CLE_PUBLIC = 'campusinfo:public';
export const CLE_ROLES = 'campusinfo:roles';

/** Route accessible sans session. Toutes les autres exigent un jeton d'accès valide. */
export const Public = () => SetMetadata(CLE_PUBLIC, true);

/**
 * Rôles admis (l'un d'eux suffit). L'administrateur a aussi les droits du conseiller :
 * `@Roles('CONSEILLER')` l'admet (voir aLeRole dans @campusinfo/shared).
 */
export const Roles = (...roles: [Role, ...Role[]]) => SetMetadata(CLE_ROLES, roles);

/** Utilisateur de la requête, posé par AuthentificationGuard. */
export const UtilisateurCourant = createParamDecorator(
  (_: unknown, contexte: ExecutionContext): UtilisateurConnecte => {
    const utilisateur = contexte.switchToHttp().getRequest<RequeteApi>().utilisateur;
    // Ne peut arriver que sur une route @Public() : erreur de programmation.
    if (!utilisateur) throw new InternalServerErrorException();
    return utilisateur;
  },
);
