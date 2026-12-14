import { Prisma } from '@campusinfo/db';
import { DUREE_URL_SIGNEE_SECONDES } from '@campusinfo/shared';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';
import { ErreurMetier } from '../commun/erreurs.ts';
import { DocumentsService } from '../documents/documents.service.ts';
import { DossierService } from '../dossiers/dossier.service.ts';
import { verrouillerDossier } from '../dossiers/verrou.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { STOCKAGE, type Stockage } from '../stockage/stockage.ts';
import { FILE_RECUS, type FileRecus } from './file-recus.ts';
import { type FactureVue, FacturesService } from './factures.service.ts';
import type { schemaPaiement } from './schemas.ts';

const { Decimal } = Prisma;

const refus = (code: 'MONTANT_SUPERIEUR_RESTE_DU' | 'FACTURE_ANNULEE', message: string) =>
  new ErreurMetier(HttpStatus.UNPROCESSABLE_ENTITY, code, message);

/**
 * Enregistrement des paiements reçus à l'agence (espèces) ou par virement. Pas de paiement en ligne :
 * seul l'administrateur enregistre (la route porte @Roles('ADMINISTRATEUR')).
 */
@Injectable()
export class PaiementsService {
  private readonly logger = new Logger('Paiements');

  constructor(
    private readonly prisma: PrismaService,
    private readonly dossiers: DossierService,
    private readonly documents: DocumentsService,
    private readonly factures: FacturesService,
    @Inject(FILE_RECUS) private readonly recus: FileRecus,
    @Inject(STOCKAGE) private readonly stockage: Stockage,
  ) {}

  /**
   * Séquence « enregistrement d'un paiement » : dans une transaction, contrôles (facture non annulée,
   * montant ≤ reste dû), Paiement, statut de la facture, journal d'audit ; si l'acompte est soldé,
   * le dossier passe de ATTENTE_ACOMPTE à DOCUMENTS_EN_COLLECTE. Le reçu PDF passe par la file.
   */
  async enregistrer(
    dossierId: string,
    factureId: string,
    donnees: z.output<typeof schemaPaiement>,
    acteurId: string,
    adresseIP?: string,
  ): Promise<{ paiementId: string; facture: FactureVue }> {
    const montant = new Decimal(donnees.montant.toFixed(2));
    const paiementId = await this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      const [facture] = await tx.$queryRaw<
        { statut: string; type: string; montantTotal: Prisma.Decimal }[]
      >`SELECT "statut", "type", "montantTotal" FROM "Facture"
        WHERE "id" = ${factureId}::uuid AND "dossierId" = ${dossierId}::uuid FOR UPDATE`;
      if (!facture)
        throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Facture introuvable');
      if (facture.statut === 'ANNULEE') throw refus('FACTURE_ANNULEE', 'Cette facture est annulée');

      const { _sum } = await tx.paiement.aggregate({
        where: { factureId },
        _sum: { montant: true },
      });
      const dejaPaye = _sum.montant ?? new Decimal(0);
      const resteDu = new Decimal(facture.montantTotal).minus(dejaPaye);
      if (montant.gt(resteDu)) {
        throw refus(
          'MONTANT_SUPERIEUR_RESTE_DU',
          `Le montant dépasse le reste dû (${resteDu.toFixed(2)})`,
        );
      }

      const paiement = await tx.paiement.create({
        data: {
          montant,
          mode: donnees.mode,
          referenceVirement: donnees.referenceVirement ?? null,
          dateReception: new Date(`${donnees.dateReception}T00:00:00.000Z`),
          factureId,
          enregistreParId: acteurId,
        },
        select: { id: true },
      });
      const solde = dejaPaye.plus(montant).equals(new Decimal(facture.montantTotal));
      await tx.facture.update({
        where: { id: factureId },
        data: { statut: solde ? 'PAYEE' : 'PARTIELLEMENT_PAYEE' },
      });
      await tx.journalAudit.create({
        data: {
          action: 'PAIEMENT_ENREGISTRE',
          entite: 'Paiement',
          entiteId: paiement.id,
          acteurId,
          adresseIP,
        },
      });
      if (solde && facture.type === 'ACOMPTE' && dossier.statut === 'ATTENTE_ACOMPTE') {
        await this.dossiers.changerStatut(
          { dossierId, vers: 'DOCUMENTS_EN_COLLECTE', auteurId: acteurId, motif: 'Acompte reçu' },
          tx,
        );
        await this.documents.verifierCompletude(tx, dossierId, acteurId);
      }
      return paiement.id;
    });

    await this.planifierRecu(paiementId);
    return { paiementId, facture: await this.factures.lire(dossierId, factureId) };
  }

  /** Relance la génération du reçu (file indisponible au moment du paiement, ou reçu à refaire). */
  async regenererRecu(dossierId: string, factureId: string, paiementId: string): Promise<void> {
    await this.trouver(dossierId, factureId, paiementId);
    await this.recus.planifier(paiementId);
  }

  /** URL signée de 5 minutes vers le reçu ; la consultation est journalisée. */
  async lienRecu(
    dossierId: string,
    factureId: string,
    paiementId: string,
    acteurId: string,
    adresseIP?: string,
  ) {
    const paiement = await this.trouver(dossierId, factureId, paiementId);
    if (!paiement.cheminRecu) {
      throw new ErreurMetier(
        HttpStatus.NOT_FOUND,
        'INTROUVABLE',
        'Le reçu est en cours de génération',
      );
    }
    const url = await this.stockage.urlSignee(paiement.cheminRecu, {
      dureeSecondes: DUREE_URL_SIGNEE_SECONDES,
      typeMime: 'application/pdf',
    });
    await this.prisma.journalAudit.create({
      data: {
        action: 'RECU_CONSULTE',
        entite: 'Paiement',
        entiteId: paiementId,
        acteurId,
        adresseIP,
      },
    });
    return { url, expireDansSecondes: DUREE_URL_SIGNEE_SECONDES };
  }

  private async trouver(dossierId: string, factureId: string, paiementId: string) {
    const paiement = await this.prisma.paiement.findFirst({
      where: { id: paiementId, factureId, facture: { dossierId } },
      select: { id: true, cheminRecu: true },
    });
    if (!paiement)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Paiement introuvable');
    return paiement;
  }

  /** Le paiement est déjà enregistré : si la file est indisponible, on journalise et l'admin pourra relancer. */
  private async planifierRecu(paiementId: string): Promise<void> {
    try {
      await this.recus.planifier(paiementId);
    } catch (erreur) {
      this.logger.error(`Reçu non planifié : ${(erreur as Error).message}`);
    }
  }
}
