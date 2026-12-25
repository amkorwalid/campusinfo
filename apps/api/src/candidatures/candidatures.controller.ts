import { StatutCandidature, TAILLE_MAX_DOCUMENT_OCTETS } from '@campusinfo/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { valider } from '../commun/validation.ts';
import { FiltreFichierTropGrand } from '../documents/filtre-fichier-trop-grand.ts';
import { CandidaturesService } from './candidatures.service.ts';

const schemaAjout = z.object({ programmeId: z.uuid() });
const schemaMiseAJour = z.object({
  statut: z.enum(Object.values(StatutCandidature) as [StatutCandidature, ...StatutCandidature[]]),
});
const schemaChoixOffre = z.object({ candidatureId: z.uuid() });

/** Candidatures d'un dossier et choix de l'offre. Toutes les routes passent par AccesDossierGuard. */
@Controller('dossiers/:dossierId')
@UseGuards(AccesDossierGuard)
export class CandidaturesController {
  constructor(private readonly candidatures: CandidaturesService) {}

  @Get('candidatures')
  lister(@Param('dossierId') dossierId: string) {
    return this.candidatures.lister(dossierId);
  }

  @Post('candidatures')
  @Roles('CONSEILLER')
  @HttpCode(HttpStatus.CREATED)
  ajouter(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.candidatures.ajouter(
      dossierId,
      valider(schemaAjout, corps).programmeId,
      acteur,
      ip,
    );
  }

  /**
   * Changement de statut, en JSON ou en multipart (champ `fichier` : lettre de réponse de l'université).
   * L'étudiant ne peut que retirer une candidature : le service refuse le reste.
   */
  @Patch('candidatures/:candidatureId')
  @UseFilters(FiltreFichierTropGrand)
  @UseInterceptors(
    FileInterceptor('fichier', { limits: { fileSize: TAILLE_MAX_DOCUMENT_OCTETS + 1, files: 1 } }),
  )
  mettreAJour(
    @Param('dossierId') dossierId: string,
    @Param('candidatureId') candidatureId: string,
    @Body() corps: unknown,
    @UploadedFile() fichier: { buffer: Buffer } | undefined,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.candidatures.mettreAJour(
      dossierId,
      identifiantOu404(candidatureId, 'Candidature'),
      valider(schemaMiseAJour, corps).statut,
      fichier?.buffer,
      acteur,
      ip,
    );
  }

  /** L'étudiant (ou son conseiller) choisit parmi les candidatures acceptées : ouvre la demande de visa. */
  @Post('offre')
  @HttpCode(HttpStatus.OK)
  choisirOffre(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.candidatures.choisirOffre(
      dossierId,
      valider(schemaChoixOffre, corps).candidatureId,
      acteur,
      ip,
    );
  }
}
