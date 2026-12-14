import { HttpStatus, Injectable } from '@nestjs/common';
import { ErreurMetier } from '../commun/erreurs.ts';
import { DossierService } from '../dossiers/dossier.service.ts';
import { exigerStatutDossier, verrouillerDossier } from '../dossiers/verrou.ts';
import { FacturesService } from '../facturation/factures.service.ts';
import { PrismaService } from '../infra/prisma.service.ts';

const SELECTION = {
  id: true,
  reponses: true,
  dateSoumission: true,
  accepteParEtudiant: true,
  programmesRecommandes: {
    select: {
      programme: {
        select: {
          id: true,
          intitule: true,
          niveau: true,
          universite: {
            select: { nom: true, ville: true, pays: { select: { code: true, nom: true } } },
          },
        },
      },
    },
  },
} as const;

/** Bilan d'orientation : l'étudiant répond, le conseiller recommande des programmes, l'étudiant accepte ou refuse. */
@Injectable()
export class BilanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dossiers: DossierService,
    private readonly factures: FacturesService,
  ) {}

  async lire(dossierId: string) {
    const bilan = await this.prisma.bilanOrientation.findUnique({
      where: { dossierId },
      select: SELECTION,
    });
    if (!bilan) throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Bilan introuvable');
    const { programmesRecommandes, ...reste } = bilan;
    return { ...reste, programmesRecommandes: programmesRecommandes.map((p) => p.programme) };
  }

  /** Enregistre les réponses (brouillon). Le premier enregistrement fait passer PROSPECT à BILAN_EN_COURS. */
  async enregistrer(dossierId: string, reponses: Record<string, unknown>, auteurId: string) {
    await this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      exigerStatutDossier(dossier, ['PROSPECT', 'BILAN_EN_COURS'], 'Remplir le bilan');
      const existant = await tx.bilanOrientation.findUnique({ where: { dossierId } });
      if (existant?.dateSoumission) {
        throw new ErreurMetier(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'ETAPE_INCOMPATIBLE',
          'Le bilan est déjà soumis',
        );
      }
      const json = reponses as object;
      await tx.bilanOrientation.upsert({
        where: { dossierId },
        create: { dossierId, reponses: json },
        update: { reponses: json },
      });
      if (dossier.statut === 'PROSPECT') {
        await this.dossiers.changerStatut(
          { dossierId, vers: 'BILAN_EN_COURS', auteurId, motif: 'Bilan démarré' },
          tx,
        );
      }
    });
    return this.lire(dossierId);
  }

  /** Soumission : avec un conseiller assigné, le dossier passe à RECOMMANDATIONS_PROPOSEES (sinon à l'assignation). */
  async soumettre(dossierId: string, auteurId: string) {
    await this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      exigerStatutDossier(dossier, ['BILAN_EN_COURS'], 'Soumettre le bilan');
      const bilan = await tx.bilanOrientation.findUnique({ where: { dossierId } });
      if (!bilan || bilan.dateSoumission) {
        throw new ErreurMetier(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'ETAPE_INCOMPATIBLE',
          'Aucun bilan à soumettre',
        );
      }
      await tx.bilanOrientation.update({
        where: { dossierId },
        data: { dateSoumission: new Date() },
      });
      if (dossier.conseillerId) {
        await this.dossiers.changerStatut(
          { dossierId, vers: 'RECOMMANDATIONS_PROPOSEES', auteurId, motif: 'Bilan soumis' },
          tx,
        );
      }
    });
    return this.lire(dossierId);
  }

  /** Programmes recommandés par le conseiller (remplace la liste). */
  async recommander(dossierId: string, programmeIds: string[]) {
    await this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      exigerStatutDossier(
        dossier,
        ['BILAN_EN_COURS', 'RECOMMANDATIONS_PROPOSEES'],
        'Recommander des programmes',
      );
      const bilan = await tx.bilanOrientation.findUnique({ where: { dossierId } });
      if (!bilan?.dateSoumission) {
        throw new ErreurMetier(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'ETAPE_INCOMPATIBLE',
          'Le bilan n’est pas soumis',
        );
      }
      const ids = [...new Set(programmeIds)];
      const existants = await tx.programme.count({ where: { id: { in: ids } } });
      if (existants !== ids.length) {
        throw new ErreurMetier(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'DONNEES_INVALIDES',
          'Programme inconnu',
          {
            champs: ['programmeIds'],
          },
        );
      }
      await tx.bilanProgramme.deleteMany({ where: { bilanId: bilan.id } });
      await tx.bilanProgramme.createMany({
        data: ids.map((programmeId) => ({ bilanId: bilan.id, programmeId })),
      });
    });
    return this.lire(dossierId);
  }

  /**
   * Réponse aux recommandations. Accepter émet la facture d'acompte et passe à ATTENTE_ACOMPTE ;
   * refuser rouvre le bilan (BILAN_EN_COURS).
   */
  async repondre(dossierId: string, accepte: boolean, auteurId: string) {
    await this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      exigerStatutDossier(dossier, ['RECOMMANDATIONS_PROPOSEES'], 'Répondre aux recommandations');
      const bilan = await tx.bilanOrientation.findUniqueOrThrow({
        where: { dossierId },
        include: { _count: { select: { programmesRecommandes: true } } },
      });
      if (accepte) {
        if (bilan._count.programmesRecommandes === 0) {
          throw new ErreurMetier(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'RECOMMANDATIONS_ABSENTES',
            'Aucun programme n’a encore été recommandé',
          );
        }
        await this.factures.emettreAcompte(tx, dossierId, auteurId);
        await tx.bilanOrientation.update({
          where: { dossierId },
          data: { accepteParEtudiant: true },
        });
        await this.dossiers.changerStatut(
          { dossierId, vers: 'ATTENTE_ACOMPTE', auteurId, motif: 'Recommandations acceptées' },
          tx,
        );
      } else {
        await tx.bilanOrientation.update({
          where: { dossierId },
          data: { accepteParEtudiant: null, dateSoumission: null },
        });
        await this.dossiers.changerStatut(
          { dossierId, vers: 'BILAN_EN_COURS', auteurId, motif: 'Recommandations refusées' },
          tx,
        );
      }
    });
    return this.lire(dossierId);
  }
}
