import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ErreurMetier } from '../commun/erreurs.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { peutAccederAuDossier } from './acces-dossier.ts';
import type { RequeteApi } from './types.ts';

const identifiant = z.uuid();

/**
 * À poser sur toute route qui porte `:dossierId` : `@UseGuards(AccesDossierGuard)`.
 * 404 si le dossier n'existe pas, 403 si l'utilisateur n'y a pas accès.
 */
@Injectable()
export class AccesDossierGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(contexte: ExecutionContext): Promise<boolean> {
    const requete = contexte.switchToHttp().getRequest<RequeteApi>();
    const { utilisateur } = requete;
    if (!utilisateur) {
      throw new ErreurMetier(
        HttpStatus.UNAUTHORIZED,
        'NON_AUTHENTIFIE',
        'Session absente ou expirée',
      );
    }

    const dossierId = identifiant.safeParse(requete.params.dossierId);
    const dossier = dossierId.success
      ? await this.prisma.dossier.findUnique({
          where: { id: dossierId.data },
          select: { etudiantId: true, conseillerId: true },
        })
      : null;
    if (!dossier)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Dossier introuvable');

    if (!peutAccederAuDossier(utilisateur, dossier)) {
      throw new ErreurMetier(HttpStatus.FORBIDDEN, 'ACCES_REFUSE', 'Accès refusé à ce dossier');
    }
    return true;
  }
}
