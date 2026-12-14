import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErreurMetier } from '../commun/erreurs.ts';
import { COOKIE_ACCES } from './cookies.ts';
import { CLE_PUBLIC } from './decorateurs.ts';
import { JetonsAcces } from './jeton-acces.ts';
import type { RequeteApi } from './types.ts';

/**
 * Guard global : toute route exige un jeton d'accès valide (cookie httpOnly), sauf @Public().
 * Pose `req.utilisateur` pour les guards suivants (rôles, accès au dossier).
 */
@Injectable()
export class AuthentificationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jetonsAcces: JetonsAcces,
  ) {}

  async canActivate(contexte: ExecutionContext): Promise<boolean> {
    const estPublique = this.reflector.getAllAndOverride<boolean>(CLE_PUBLIC, [
      contexte.getHandler(),
      contexte.getClass(),
    ]);
    if (estPublique) return true;

    const requete = contexte.switchToHttp().getRequest<RequeteApi>();
    const jeton: unknown = requete.cookies?.[COOKIE_ACCES];
    const utilisateur = typeof jeton === 'string' ? await this.jetonsAcces.verifier(jeton) : null;
    if (!utilisateur) {
      throw new ErreurMetier(
        HttpStatus.UNAUTHORIZED,
        'NON_AUTHENTIFIE',
        'Session absente ou expirée',
      );
    }
    requete.utilisateur = utilisateur;
    return true;
  }
}
