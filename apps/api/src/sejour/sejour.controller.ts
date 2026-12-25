import { StatutDemande } from '@campusinfo/shared';
import { Body, Controller, Get, Param, Patch, Put, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { valider } from '../commun/validation.ts';
import { SejourService } from './sejour.service.ts';

const statut = z.enum(Object.values(StatutDemande) as [StatutDemande, ...StatutDemande[]]);
const schemaLogement = z.object({
  ville: z.string().trim().min(1).max(100),
  budgetMax: z.number().min(0).max(1_000_000).nullable().optional(),
});
const schemaAccueil = z.object({
  numeroVol: z.string().trim().max(20).nullable().optional(),
  dateArrivee: z.iso.datetime().nullable().optional(),
});
const schemaLogementTraitement = z.object({
  statut,
  optionChoisie: z.string().trim().max(500).optional(),
});
const schemaAccueilTraitement = z.object({ statut });

/** Logement et accueil à l'aéroport : l'étudiant demande, le conseiller traite (l'étudiant peut annuler). */
@Controller('dossiers/:dossierId')
@UseGuards(AccesDossierGuard)
export class SejourController {
  constructor(private readonly sejour: SejourService) {}

  /** 404 tant que l'étudiant n'a rien demandé. */
  @Get('logement')
  logement(@Param('dossierId') dossierId: string) {
    return this.sejour.lireLogement(dossierId);
  }

  @Put('logement')
  demanderLogement(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
  ) {
    return this.sejour.demanderLogement(dossierId, valider(schemaLogement, corps), acteur);
  }

  @Patch('logement')
  traiterLogement(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
  ) {
    return this.sejour.traiterLogement(dossierId, valider(schemaLogementTraitement, corps), acteur);
  }

  @Get('accueil-aeroport')
  accueil(@Param('dossierId') dossierId: string) {
    return this.sejour.lireAccueil(dossierId);
  }

  @Put('accueil-aeroport')
  demanderAccueil(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
  ) {
    return this.sejour.demanderAccueil(dossierId, valider(schemaAccueil, corps), acteur);
  }

  @Patch('accueil-aeroport')
  traiterAccueil(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
  ) {
    return this.sejour.traiterAccueil(dossierId, valider(schemaAccueilTraitement, corps), acteur);
  }
}
