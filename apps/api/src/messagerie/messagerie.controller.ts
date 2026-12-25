import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { valider } from '../commun/validation.ts';
import { MessagerieService } from './messagerie.service.ts';

const schemaMessage = z.object({ contenu: z.string().trim().min(1).max(5000) });

/** Messagerie rattachée au dossier : étudiant propriétaire, conseiller assigné, administrateur. */
@Controller('dossiers/:dossierId/messages')
@UseGuards(AccesDossierGuard)
export class MessagerieController {
  constructor(private readonly messagerie: MessagerieService) {}

  @Get()
  lister(@Param('dossierId') dossierId: string) {
    return this.messagerie.lister(dossierId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  envoyer(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() u: UtilisateurConnecte,
  ) {
    return this.messagerie.envoyer(dossierId, valider(schemaMessage, corps).contenu, u);
  }

  @Post('lus')
  @HttpCode(HttpStatus.OK)
  async lus(@Param('dossierId') dossierId: string, @UtilisateurCourant() u: UtilisateurConnecte) {
    return { marques: await this.messagerie.marquerLus(dossierId, u.id) };
  }
}
