import { Injectable } from '@nestjs/common';
import { PrismaService } from '../infra/prisma.service.ts';

/** Statuts où le dossier est « actif » (il occupe un conseiller). */
const STATUTS_ACTIFS = [
  'BILAN_EN_COURS',
  'RECOMMANDATIONS_PROPOSEES',
  'ATTENTE_ACOMPTE',
  'DOCUMENTS_EN_COLLECTE',
  'CANDIDATURES_EN_COURS',
  'ATTENTE_REPONSES',
  'CHOIX_OFFRE',
  'VISA_EN_COURS',
  'VISA_REFUSE',
  'PREPARATION_DEPART',
] as const;

const decimal = (v: { toFixed(n: number): string } | null | undefined) =>
  v ? v.toFixed(2) : '0.00';

/** Tableau de pilotage de l'administrateur : chiffres calculés à la demande, jamais stockés. */
@Injectable()
export class PilotageService {
  constructor(private readonly prisma: PrismaService) {}

  async tableauDeBord(maintenant = new Date()) {
    const debutMois = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), 1));
    const il6Mois = new Date(
      Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - 5, 1),
    );

    const [
      parStatut,
      conseillers,
      sansConseiller,
      paiements,
      encaisseMois,
      factures,
      documentsAValider,
      rdvAVenir,
    ] = await Promise.all([
      this.prisma.dossier.groupBy({ by: ['statut'], _count: { _all: true } }),
      this.prisma.conseiller.findMany({
        where: { utilisateur: { role: 'CONSEILLER', statutCompte: 'ACTIF' } },
        select: {
          utilisateur: { select: { id: true, prenom: true, nom: true } },
          _count: { select: { dossiers: { where: { statut: { in: [...STATUTS_ACTIFS] } } } } },
        },
      }),
      this.prisma.dossier.count({
        where: { conseillerId: null, statut: { in: [...STATUTS_ACTIFS] } },
      }),
      this.prisma.paiement.findMany({
        where: { dateReception: { gte: il6Mois }, facture: { statut: { not: 'ANNULEE' } } },
        select: { montant: true, mode: true, dateReception: true },
      }),
      this.prisma.paiement.aggregate({
        where: { dateReception: { gte: debutMois }, facture: { statut: { not: 'ANNULEE' } } },
        _sum: { montant: true },
      }),
      this.prisma.facture.findMany({
        where: { statut: { in: ['EMISE', 'PARTIELLEMENT_PAYEE'] } },
        orderBy: { dateEmission: 'asc' },
        select: {
          id: true,
          numero: true,
          montantTotal: true,
          dateEmission: true,
          dossier: {
            select: {
              id: true,
              reference: true,
              etudiant: { select: { utilisateur: { select: { prenom: true, nom: true } } } },
            },
          },
          paiements: { select: { montant: true } },
        },
      }),
      this.prisma.document.count({ where: { statut: 'SOUMIS' } }),
      this.prisma.rendezVous.count({
        where: { statut: { in: ['DEMANDE', 'CONFIRME'] }, dateHeure: { gt: maintenant } },
      }),
    ]);

    // Encaissements des 6 derniers mois, par mois et par mode (somme en centimes entiers : pas de flottant).
    const parMois = new Map<string, bigint>();
    const parMode = new Map<string, bigint>();
    for (let i = 5; i >= 0; i--) {
      parMois.set(
        new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() - i, 1))
          .toISOString()
          .slice(0, 7),
        0n,
      );
    }
    const centimes = (m: { toString(): string }) => BigInt(Math.round(Number(m.toString()) * 100));
    for (const p of paiements) {
      const mois = p.dateReception.toISOString().slice(0, 7);
      if (parMois.has(mois)) parMois.set(mois, parMois.get(mois)! + centimes(p.montant));
      parMode.set(p.mode, (parMode.get(p.mode) ?? 0n) + centimes(p.montant));
    }
    const enMontant = (c: bigint) => (Number(c) / 100).toFixed(2);

    const impayees = factures.map((f) => {
      const paye = f.paiements.reduce((s, p) => s + centimes(p.montant), 0n);
      return {
        id: f.id,
        numero: f.numero,
        dossierId: f.dossier.id,
        reference: f.dossier.reference,
        etudiant: `${f.dossier.etudiant.utilisateur.prenom} ${f.dossier.etudiant.utilisateur.nom}`,
        dateEmission: f.dateEmission,
        resteDu: centimes(f.montantTotal) - paye,
      };
    });

    return {
      dossiersParStatut: parStatut.map((s) => ({ statut: s.statut, nombre: s._count._all })),
      chargeConseillers: conseillers
        .map((c) => ({ ...c.utilisateur, dossiersActifs: c._count.dossiers }))
        .sort((a, b) => b.dossiersActifs - a.dossiersActifs || a.nom.localeCompare(b.nom)),
      dossiersSansConseiller: sansConseiller,
      encaissements: {
        moisCourant: decimal(encaisseMois._sum.montant),
        parMois: [...parMois].map(([mois, c]) => ({ mois, montant: enMontant(c) })),
        parMode: [...parMode].map(([mode, c]) => ({ mode, montant: enMontant(c) })),
      },
      facturesImpayees: {
        nombre: impayees.length,
        montantRestant: enMontant(impayees.reduce((s, f) => s + f.resteDu, 0n)),
        plusAnciennes: impayees.slice(0, 10).map((f) => ({ ...f, resteDu: enMontant(f.resteDu) })),
      },
      documentsAValider,
      rendezVousAVenir: rdvAVenir,
    };
  }
}
