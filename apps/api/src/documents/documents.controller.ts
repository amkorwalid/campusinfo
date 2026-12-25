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
  Put,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { TAILLE_MAX_DOCUMENT_OCTETS } from '@campusinfo/shared';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { valider } from '../commun/validation.ts';
import { FiltreFichierTropGrand } from './filtre-fichier-trop-grand.ts';
import { DocumentsService } from './documents.service.ts';
import {
  schemaDecisionDocument,
  schemaDemandeNouvelleVersion,
  schemaDestination,
  schemaEnvoiDocument,
} from './schemas.ts';

interface FichierEnvoye {
  buffer: Buffer;
}

/**
 * Documents d'un dossier. Toutes les routes portent `:dossierId` et donc AccesDossierGuard :
 * étudiant propriétaire, conseiller assigné ou administrateur. Aucune route ne renvoie le fichier lui-même.
 */
@Controller('dossiers/:dossierId')
@UseGuards(AccesDossierGuard)
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  /** Choix de la destination : génère la checklist des documents requis du pays. */
  @Put('destination')
  destination(@Param('dossierId') dossierId: string, @Body() corps: unknown) {
    const { paysId } = valider(schemaDestination, corps);
    return this.documents.definirDestination(dossierId, paysId);
  }

  @Get('documents')
  lister(@Param('dossierId') dossierId: string) {
    return this.documents.lister(dossierId);
  }

  /** Envoi d'un fichier (multipart : champs `type` et `fichier`). Crée une nouvelle version SOUMIS. */
  @Post('documents')
  @HttpCode(HttpStatus.CREATED)
  @UseFilters(FiltreFichierTropGrand)
  // Une limite d'un octet au-dessus du maximum : le service refuse proprement avec FICHIER_TROP_GRAND.
  @UseInterceptors(
    FileInterceptor('fichier', { limits: { fileSize: TAILLE_MAX_DOCUMENT_OCTETS + 1, files: 1 } }),
  )
  envoyer(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UploadedFile() fichier: FichierEnvoye | undefined,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
  ) {
    const { type } = valider(schemaEnvoiDocument, corps);
    if (!fichier) {
      throw new ErreurMetier(HttpStatus.BAD_REQUEST, 'DONNEES_INVALIDES', 'Fichier manquant', {
        champs: ['fichier'],
      });
    }
    return this.documents.envoyer(dossierId, type, fichier.buffer, acteur);
  }

  /** URL signée de 5 minutes ; la consultation est journalisée. */
  @Get('documents/:documentId/lien')
  lien(
    @Param('dossierId') dossierId: string,
    @Param('documentId') documentId: string,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.documents.lienConsultation(
      dossierId,
      identifiantOu404(documentId, 'Document'),
      acteur,
      ip,
    );
  }

  /** Validation ou refus (motif obligatoire) par le conseiller. */
  @Patch('documents/:documentId')
  @Roles('CONSEILLER')
  decider(
    @Param('dossierId') dossierId: string,
    @Param('documentId') documentId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.documents.decider(
      dossierId,
      identifiantOu404(documentId, 'Document'),
      valider(schemaDecisionDocument, corps),
      acteur,
      ip,
    );
  }

  /** Demande d'une nouvelle version d'un document validé. */
  @Post('documents/:documentId/nouvelle-version')
  @Roles('CONSEILLER')
  @HttpCode(HttpStatus.CREATED)
  redemander(
    @Param('dossierId') dossierId: string,
    @Param('documentId') documentId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    const { motif } = valider(schemaDemandeNouvelleVersion, corps ?? {});
    return this.documents.redemander(
      dossierId,
      identifiantOu404(documentId, 'Document'),
      motif,
      acteur,
      ip,
    );
  }
}
