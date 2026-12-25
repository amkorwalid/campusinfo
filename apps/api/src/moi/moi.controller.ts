import { Controller, Get, HttpStatus } from '@nestjs/common';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { CandidaturesService } from '../candidatures/candidatures.service.ts';
import { DossierService } from '../dossiers/dossier.service.ts';
import { FacturesService } from '../facturation/factures.service.ts';
import { PrismaService } from '../infra/prisma.service.ts';

/** Espace de l'étudiant connecté : jamais d'identifiant dans l'URL, donc jamais le dossier d'un autre. */
@Controller('moi')
@Roles('ETUDIANT')
export class MoiController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dossiers: DossierService,
    private readonly candidatures: CandidaturesService,
    private readonly factures: FacturesService,
  ) {}

  /** Dossier en cours (sinon le plus récent) avec ses candidatures. */
  @Get('dossier')
  async dossier(@UtilisateurCourant() utilisateur: UtilisateurConnecte) {
    const courant = await this.prisma.dossier.findFirst({
      where: { etudiantId: utilisateur.id },
      orderBy: [{ dateOuverture: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });
    if (!courant) throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Aucun dossier');
    return {
      ...(await this.dossiers.lire(courant.id)),
      candidatures: await this.candidatures.lister(courant.id),
    };
  }

  @Get('factures')
  factures_(@UtilisateurCourant() utilisateur: UtilisateurConnecte) {
    return this.factures.listerPourEtudiant(utilisateur.id);
  }
}
