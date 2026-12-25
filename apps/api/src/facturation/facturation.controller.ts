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
import { Inject } from '@nestjs/common';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { valider } from '../commun/validation.ts';
import { CONFIG, type Config } from '../config/config.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { FacturesService } from './factures.service.ts';
import { PaiementsService } from './paiements.service.ts';
import { PrestationsService } from './prestations.service.ts';
import {
  schemaFacture,
  schemaPaiement,
  schemaPrestation,
  schemaPrestationModif,
} from './schemas.ts';

/** Tarifs : lecture pour l'équipe, écriture pour l'administrateur. */
@Controller('prestations')
export class PrestationsController {
  constructor(private readonly prestations: PrestationsService) {}

  @Get()
  @Roles('CONSEILLER')
  lister() {
    return this.prestations.lister();
  }

  @Post()
  @Roles('ADMINISTRATEUR')
  creer(@Body() corps: unknown) {
    return this.prestations.creer(valider(schemaPrestation, corps));
  }

  @Patch(':id')
  @Roles('ADMINISTRATEUR')
  modifier(@Param('id') id: string, @Body() corps: unknown) {
    return this.prestations.modifier(
      identifiantOu404(id, 'Prestation'),
      valider(schemaPrestationModif, corps),
    );
  }

  @Delete(':id')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.NO_CONTENT)
  async supprimer(@Param('id') id: string) {
    await this.prestations.supprimer(identifiantOu404(id, 'Prestation'));
  }
}

/** Factures, paiements et RIB d'un dossier. Pas de paiement en ligne : l'administrateur enregistre. */
@Controller('dossiers/:dossierId')
@UseGuards(AccesDossierGuard)
export class FacturesController {
  constructor(
    private readonly factures: FacturesService,
    private readonly paiements: PaiementsService,
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Get('factures')
  lister(@Param('dossierId') dossierId: string) {
    return this.factures.lister(dossierId);
  }

  @Get('factures/:factureId')
  lire(@Param('dossierId') dossierId: string, @Param('factureId') factureId: string) {
    return this.factures.lire(dossierId, identifiantOu404(factureId, 'Facture'));
  }

  @Post('factures')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.CREATED)
  emettre(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.factures.emettre(dossierId, valider(schemaFacture, corps), acteur.id, ip);
  }

  @Post('factures/:factureId/annulation')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.OK)
  annuler(
    @Param('dossierId') dossierId: string,
    @Param('factureId') factureId: string,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.factures.annuler(dossierId, identifiantOu404(factureId, 'Facture'), acteur.id, ip);
  }

  @Post('factures/:factureId/paiements')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.CREATED)
  async enregistrer(
    @Param('dossierId') dossierId: string,
    @Param('factureId') factureId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    const { facture } = await this.paiements.enregistrer(
      dossierId,
      identifiantOu404(factureId, 'Facture'),
      valider(schemaPaiement, corps),
      acteur.id,
      ip,
    );
    return facture;
  }

  @Get('factures/:factureId/paiements/:paiementId/recu')
  recu(
    @Param('dossierId') dossierId: string,
    @Param('factureId') factureId: string,
    @Param('paiementId') paiementId: string,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.paiements.lienRecu(
      dossierId,
      identifiantOu404(factureId, 'Facture'),
      identifiantOu404(paiementId, 'Paiement'),
      acteur.id,
      ip,
    );
  }

  @Post('factures/:factureId/paiements/:paiementId/recu')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.ACCEPTED)
  async regenerer(
    @Param('dossierId') dossierId: string,
    @Param('factureId') factureId: string,
    @Param('paiementId') paiementId: string,
  ) {
    await this.paiements.regenererRecu(
      dossierId,
      identifiantOu404(factureId, 'Facture'),
      identifiantOu404(paiementId, 'Paiement'),
    );
  }

  /** RIB de l'agence avec la référence du dossier à indiquer dans le virement. */
  @Get('rib')
  async rib(@Param('dossierId') dossierId: string) {
    const dossier = await this.prisma.dossier.findUniqueOrThrow({
      where: { id: dossierId },
      select: { reference: true },
    });
    const c = this.config;
    return {
      configure: !!c.AGENCE_RIB || !!c.AGENCE_IBAN,
      titulaire: c.AGENCE_TITULAIRE ?? null,
      banque: c.AGENCE_BANQUE ?? null,
      rib: c.AGENCE_RIB ?? null,
      iban: c.AGENCE_IBAN ?? null,
      bic: c.AGENCE_BIC ?? null,
      referenceVirement: dossier.reference,
    };
  }
}
