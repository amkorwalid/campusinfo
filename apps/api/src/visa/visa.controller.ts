import { StatutVisa } from '@campusinfo/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { valider } from '../commun/validation.ts';
import { VisaService } from './visa.service.ts';

const date = z.iso.date();
const schemaMiseAJourVisa = z.object({
  statut: z.enum(Object.values(StatutVisa) as [StatutVisa, ...StatutVisa[]]).optional(),
  motifRefus: z.string().trim().max(1000).optional(),
  dateDepot: date.optional(),
  dateDecision: date.optional(),
});
const schemaNouvelleEtape = z.object({
  libelle: z.string().trim().min(1).max(200),
  echeance: date.optional(),
});
const schemaModifEtape = z.object({
  libelle: z.string().trim().min(1).max(200).optional(),
  faite: z.boolean().optional(),
  echeance: date.nullable().optional(),
});

/** Procédure de visa : lecture pour l'étudiant et son conseiller, écriture réservée au conseiller. */
@Controller('dossiers/:dossierId/visas')
@UseGuards(AccesDossierGuard)
export class VisaController {
  constructor(private readonly visas: VisaService) {}

  @Get()
  lister(@Param('dossierId') dossierId: string) {
    return this.visas.lister(dossierId);
  }

  /** Nouvelle demande après un refus (tentative suivante). */
  @Post()
  @Roles('CONSEILLER')
  @HttpCode(HttpStatus.CREATED)
  nouvelleTentative(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.visas.nouvelleTentative(dossierId, acteur.id, ip);
  }

  @Patch(':visaId')
  @Roles('CONSEILLER')
  mettreAJour(
    @Param('dossierId') dossierId: string,
    @Param('visaId') visaId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.visas.mettreAJour(
      dossierId,
      identifiantOu404(visaId, 'Visa'),
      valider(schemaMiseAJourVisa, corps),
      acteur.id,
      ip,
    );
  }

  @Post(':visaId/etapes')
  @Roles('CONSEILLER')
  @HttpCode(HttpStatus.CREATED)
  ajouterEtape(
    @Param('dossierId') dossierId: string,
    @Param('visaId') visaId: string,
    @Body() corps: unknown,
  ) {
    return this.visas.ajouterEtape(
      dossierId,
      identifiantOu404(visaId, 'Visa'),
      valider(schemaNouvelleEtape, corps),
    );
  }

  @Patch(':visaId/etapes/:etapeId')
  @Roles('CONSEILLER')
  modifierEtape(
    @Param('dossierId') dossierId: string,
    @Param('visaId') visaId: string,
    @Param('etapeId') etapeId: string,
    @Body() corps: unknown,
  ) {
    return this.visas.modifierEtape(
      dossierId,
      identifiantOu404(visaId, 'Visa'),
      identifiantOu404(etapeId, 'Étape'),
      valider(schemaModifEtape, corps),
    );
  }

  @Delete(':visaId/etapes/:etapeId')
  @Roles('CONSEILLER')
  @HttpCode(HttpStatus.NO_CONTENT)
  async supprimerEtape(
    @Param('dossierId') dossierId: string,
    @Param('visaId') visaId: string,
    @Param('etapeId') etapeId: string,
  ) {
    await this.visas.supprimerEtape(
      dossierId,
      identifiantOu404(visaId, 'Visa'),
      identifiantOu404(etapeId, 'Étape'),
    );
  }
}
