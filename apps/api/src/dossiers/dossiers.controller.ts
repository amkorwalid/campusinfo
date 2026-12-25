import { StatutDossier } from '@campusinfo/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { valider } from '../commun/validation.ts';
import { type DossierVu, DossierService } from './dossier.service.ts';
import { peutDeclencherTransition } from './politique-transitions.ts';

const schemaChangementStatut = z.object({
  statut: z.enum(Object.values(StatutDossier) as [StatutDossier, ...StatutDossier[]]),
  motif: z.string().trim().max(1000).optional(),
});

const schemaAssignation = z.object({ conseillerId: z.uuid() });

@Controller('dossiers')
export class DossiersController {
  constructor(private readonly dossiers: DossierService) {}

  /** Filtré selon le rôle : chacun ne reçoit que les dossiers auxquels il a accès. */
  @Get()
  lister(@UtilisateurCourant() utilisateur: UtilisateurConnecte): Promise<DossierVu[]> {
    return this.dossiers.lister(utilisateur);
  }

  /** Nouveau dossier d'un étudiant : possible seulement quand l'ancien est ARCHIVE. */
  @Post()
  @Roles('ETUDIANT')
  @HttpCode(HttpStatus.CREATED)
  ouvrir(@UtilisateurCourant() utilisateur: UtilisateurConnecte): Promise<DossierVu> {
    return this.dossiers.ouvrirNouveauDossier(utilisateur.id);
  }

  @Get(':dossierId')
  @UseGuards(AccesDossierGuard)
  lire(@Param('dossierId') dossierId: string): Promise<DossierVu> {
    return this.dossiers.lire(dossierId);
  }

  @Get(':dossierId/historique')
  @UseGuards(AccesDossierGuard)
  historique(@Param('dossierId') dossierId: string) {
    return this.dossiers.historique(dossierId);
  }

  /** Changement de statut manuel : le graphe des transitions et le motif sont vérifiés par le service. */
  @Post(':dossierId/statut')
  @UseGuards(AccesDossierGuard)
  @HttpCode(HttpStatus.OK)
  async changerStatut(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() utilisateur: UtilisateurConnecte,
  ): Promise<DossierVu> {
    const { statut, motif } = valider(schemaChangementStatut, corps);
    const actuel = await this.dossiers.lire(dossierId);
    if (!peutDeclencherTransition(utilisateur.role, actuel.statut, statut)) {
      throw new ErreurMetier(
        HttpStatus.FORBIDDEN,
        'ACCES_REFUSE',
        'Vous ne pouvez pas effectuer ce changement de statut',
      );
    }
    await this.dossiers.changerStatut({
      dossierId,
      vers: statut,
      auteurId: utilisateur.id,
      motif,
    });
    return this.dossiers.lire(dossierId);
  }

  /** Assignation ou réassignation : réservée à l'administrateur. */
  @Put(':dossierId/conseiller')
  @Roles('ADMINISTRATEUR')
  @UseGuards(AccesDossierGuard)
  assigner(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ): Promise<DossierVu> {
    const { conseillerId } = valider(schemaAssignation, corps);
    return this.dossiers.assigner(dossierId, conseillerId, acteur, ip);
  }
}
