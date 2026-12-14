import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { valider } from '../commun/validation.ts';
import { BilanService } from './bilan.service.ts';

const schemaReponses = z.object({ reponses: z.record(z.string(), z.unknown()) });
const schemaRecommandations = z.object({ programmeIds: z.array(z.uuid()).max(50) });
const schemaReponse = z.object({ accepte: z.boolean() });

@Controller('dossiers/:dossierId/bilan')
@UseGuards(AccesDossierGuard)
export class BilanController {
  constructor(private readonly bilan: BilanService) {}

  @Get()
  lire(@Param('dossierId') dossierId: string) {
    return this.bilan.lire(dossierId);
  }

  @Put()
  enregistrer(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
  ) {
    return this.bilan.enregistrer(dossierId, valider(schemaReponses, corps).reponses, acteur.id);
  }

  @Post('soumission')
  @HttpCode(HttpStatus.OK)
  soumettre(
    @Param('dossierId') dossierId: string,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
  ) {
    return this.bilan.soumettre(dossierId, acteur.id);
  }

  @Put('recommandations')
  @Roles('CONSEILLER')
  recommander(@Param('dossierId') dossierId: string, @Body() corps: unknown) {
    return this.bilan.recommander(dossierId, valider(schemaRecommandations, corps).programmeIds);
  }

  @Post('reponse')
  @HttpCode(HttpStatus.OK)
  repondre(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
  ) {
    return this.bilan.repondre(dossierId, valider(schemaReponse, corps).accepte, acteur.id);
  }
}
