import { aLeRole, type Role } from '@campusinfo/shared';
import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErreurMetier } from '../commun/erreurs.ts';
import { CLE_ROLES } from './decorateurs.ts';
import type { RequeteApi } from './types.ts';

/** Guard global : applique @Roles(). Sans @Roles(), tout utilisateur connecté passe. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexte: ExecutionContext): boolean {
    const requis = this.reflector.getAllAndOverride<Role[] | undefined>(CLE_ROLES, [
      contexte.getHandler(),
      contexte.getClass(),
    ]);
    if (!requis?.length) return true;

    const { utilisateur } = contexte.switchToHttp().getRequest<RequeteApi>();
    if (utilisateur && requis.some((role) => aLeRole(utilisateur.role, role))) return true;
    throw new ErreurMetier(HttpStatus.FORBIDDEN, 'ACCES_REFUSE', 'Accès refusé');
  }
}
