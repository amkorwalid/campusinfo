import { Prisma, prochainNumeroFacture } from '@campusinfo/db';
import type { StatutDossier, TypeFacture } from '@campusinfo/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { ErreurMetier } from '../commun/erreurs.ts';
import { verrouillerDossier } from '../dossiers/verrou.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';
import type { schemaFacture } from './schemas.ts';

const { Decimal } = Prisma;

const SELECTION = {
  id: true,
  numero: true,
  type: true,
  montantTotal: true,
  devise: true,
  statut: true,
  dateEmission: true,
  dateEcheance: true,
  dossierId: true,
  lignes: {
    select: {
      id: true,
      quantite: true,
      prixUnitaire: true,
      prestation: { select: { id: true, libelle: true } },
    },
    orderBy: { id: 'asc' },
  },
  paiements: {
    select: {
      id: true,
      montant: true,
      mode: true,
      referenceVirement: true,
      dateReception: true,
      cheminRecu: true,
    },
    orderBy: { id: 'asc' },
  },
} as const satisfies Prisma.FactureSelect;

type LigneFacture = Prisma.FactureGetPayload<{ select: typeof SELECTION }>;

/** Facture telle que l'API la renvoie : montants en texte décimal, jamais de clé de stockage. */
export const presenterFacture = ({ paiements, ...facture }: LigneFacture) => {
  const totalPaye = paiements.reduce((somme, p) => somme.plus(p.montant), new Decimal(0));
  return {
    ...facture,
    paiements: paiements.map(({ cheminRecu, ...p }) => ({
      ...p,
      recuDisponible: cheminRecu !== null,
    })),
    totalPaye,
    resteDu: facture.statut === 'ANNULEE' ? new Decimal(0) : facture.montantTotal.minus(totalPaye),
  };
};
export type FactureVue = ReturnType<typeof presenterFacture>;

export const SELECTION_FACTURE = SELECTION;

/** Dossiers où l'on n'émet plus de facture. */
const DOSSIER_CLOS: readonly StatutDossier[] = ['ANNULE', 'ARCHIVE'];

interface LigneAEmettre {
  prestationId: string;
  quantite: number;
  prixUnitaire: Prisma.Decimal;
}

const refus = (
  code: 'ETAPE_INCOMPATIBLE' | 'ACOMPTE_NON_CONFIGURE' | 'TRANSITION_INTERDITE',
  msg: string,
) => new ErreurMetier(HttpStatus.UNPROCESSABLE_ENTITY, code, msg);

@Injectable()
export class FacturesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async lister(dossierId: string): Promise<FactureVue[]> {
    const factures = await this.prisma.facture.findMany({
      where: { dossierId },
      select: SELECTION,
      orderBy: { id: 'asc' },
    });
    return factures.map(presenterFacture);
  }

  /** Factures de l'étudiant connecté, tous dossiers confondus (GET /moi/factures). */
  async listerPourEtudiant(etudiantId: string): Promise<FactureVue[]> {
    const factures = await this.prisma.facture.findMany({
      where: { dossier: { etudiantId } },
      select: SELECTION,
      orderBy: { id: 'desc' },
    });
    return factures.map(presenterFacture);
  }

  async lire(dossierId: string, factureId: string): Promise<FactureVue> {
    const facture = await this.prisma.facture.findFirst({
      where: { id: factureId, dossierId },
      select: SELECTION,
    });
    if (!facture)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Facture introuvable');
    return presenterFacture(facture);
  }

  /** Émission par l'administrateur : prix copiés depuis les prestations, numéro attribué dans la transaction. */
  async emettre(
    dossierId: string,
    donnees: z.output<typeof schemaFacture>,
    acteurId: string,
    adresseIP?: string,
  ): Promise<FactureVue> {
    const { id, reference } = await this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      if (DOSSIER_CLOS.includes(dossier.statut)) {
        throw refus('ETAPE_INCOMPATIBLE', 'Ce dossier est clos : plus de facture possible');
      }
      const ids = [...new Set(donnees.lignes.map((l) => l.prestationId))];
      const prestations = await tx.prestation.findMany({ where: { id: { in: ids } } });
      if (prestations.length !== ids.length) {
        throw new ErreurMetier(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'DONNEES_INVALIDES',
          'Prestation inconnue',
          { champs: ['lignes'] },
        );
      }
      const prix = new Map(prestations.map((p) => [p.id, p.prix]));
      const lignes = donnees.lignes.map((l) => ({
        prestationId: l.prestationId,
        quantite: l.quantite,
        prixUnitaire: prix.get(l.prestationId)!,
      }));
      const facture = await this.creerFacture(tx, dossierId, donnees.type, lignes, acteurId, {
        dateEcheance: donnees.dateEcheance,
        adresseIP,
      });
      return { id: facture.id, reference: dossier.reference };
    });
    await this.prevenirEtudiant(
      dossierId,
      reference,
      'Une nouvelle facture est disponible dans votre espace.',
    );
    return this.lire(dossierId, id);
  }

  /**
   * Facture d'acompte : les prestations marquées « acompte » dans le catalogue des tarifs. Appelée dans la
   * transaction où l'étudiant accepte les recommandations. Réutilise l'acompte déjà émis s'il existe.
   */
  async emettreAcompte(
    tx: Prisma.TransactionClient,
    dossierId: string,
    acteurId: string,
  ): Promise<{ id: string }> {
    const existante = await tx.facture.findFirst({
      where: { dossierId, type: 'ACOMPTE', statut: { not: 'ANNULEE' } },
      select: { id: true },
    });
    if (existante) return existante;
    const prestations = await tx.prestation.findMany({ where: { acompte: true } });
    if (prestations.length === 0) {
      throw refus(
        'ACOMPTE_NON_CONFIGURE',
        'Aucun tarif d’acompte n’est configuré : contactez l’agence',
      );
    }
    return this.creerFacture(
      tx,
      dossierId,
      'ACOMPTE',
      prestations.map((p) => ({ prestationId: p.id, quantite: 1, prixUnitaire: p.prix })),
      acteurId,
    );
  }

  /** Annule une facture qui n'a reçu aucun paiement. */
  async annuler(
    dossierId: string,
    factureId: string,
    acteurId: string,
    adresseIP?: string,
  ): Promise<FactureVue> {
    await this.prisma.$transaction(async (tx) => {
      await verrouillerDossier(tx, dossierId);
      const facture = await tx.facture.findFirst({
        where: { id: factureId, dossierId },
        select: { statut: true, _count: { select: { paiements: true } } },
      });
      if (!facture)
        throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Facture introuvable');
      if (facture.statut === 'ANNULEE') {
        throw refus('TRANSITION_INTERDITE', 'Cette facture est déjà annulée');
      }
      if (facture._count.paiements > 0) {
        throw refus(
          'TRANSITION_INTERDITE',
          'Une facture qui a reçu un paiement ne peut pas être annulée',
        );
      }
      await tx.facture.update({ where: { id: factureId }, data: { statut: 'ANNULEE' } });
      await tx.journalAudit.create({
        data: {
          action: 'FACTURE_ANNULEE',
          entite: 'Facture',
          entiteId: factureId,
          acteurId,
          adresseIP,
        },
      });
    });
    return this.lire(dossierId, factureId);
  }

  // ---------- Internes ----------

  private async creerFacture(
    tx: Prisma.TransactionClient,
    dossierId: string,
    type: TypeFacture,
    lignes: LigneAEmettre[],
    acteurId: string,
    options: { dateEcheance?: string; adresseIP?: string } = {},
  ): Promise<{ id: string }> {
    if (type === 'ACOMPTE') {
      const deja = await tx.facture.findFirst({
        where: { dossierId, type: 'ACOMPTE', statut: { not: 'ANNULEE' } },
        select: { id: true },
      });
      if (deja) {
        throw new ErreurMetier(
          HttpStatus.CONFLICT,
          'CONFLIT',
          'Une facture d’acompte est déjà en cours pour ce dossier',
        );
      }
    }
    const total = lignes.reduce(
      (somme, l) => somme.plus(l.prixUnitaire.times(l.quantite)),
      new Decimal(0),
    );
    const facture = await tx.facture.create({
      data: {
        numero: await prochainNumeroFacture(tx),
        type,
        montantTotal: total,
        dateEcheance: options.dateEcheance
          ? new Date(`${options.dateEcheance}T00:00:00.000Z`)
          : null,
        dossierId,
        lignes: { create: lignes },
      },
      select: { id: true },
    });
    await tx.journalAudit.create({
      data: {
        action: 'FACTURE_EMISE',
        entite: 'Facture',
        entiteId: facture.id,
        acteurId,
        adresseIP: options.adresseIP,
      },
    });
    return facture;
  }

  private prevenirEtudiant(dossierId: string, _reference: string, message: string) {
    return this.notifications.notifierEtudiant(dossierId, {
      type: 'FACTURE',
      nomJob: 'facture-emise',
      message,
      sujetEmail: 'Campus Info — nouvelle facture',
      lien: '/etudiant/factures',
    });
  }
}
