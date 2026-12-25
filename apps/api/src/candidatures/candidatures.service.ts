import { type Prisma } from '@campusinfo/db';
import {
  estTransitionCandidatureAutorisee,
  ETAPES_VISA_PAR_DEFAUT,
  REPONSES_UNIVERSITE,
  type Role,
  type StatutCandidature,
} from '@campusinfo/shared';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ErreurMetier } from '../commun/erreurs.ts';
import { estDoublon } from '../commun/prisma.ts';
import { CONFIG, type Config } from '../config/config.ts';
import { DossierService } from '../dossiers/dossier.service.ts';
import { exigerStatutDossier, verrouillerDossier } from '../dossiers/verrou.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { emailMiseAJourDossier } from '../notifications/emails.ts';
import { FILE_EMAILS, type FileEmails, planifierEmail } from '../notifications/file-emails.ts';
import { FichiersDossier } from '../stockage/fichiers-dossier.ts';

const SELECTION = {
  id: true,
  statut: true,
  offreChoisie: true,
  dateSoumission: true,
  dateReponse: true,
  programmeId: true,
  documentReponseId: true,
  programme: {
    select: {
      id: true,
      intitule: true,
      niveau: true,
      universite: {
        select: { id: true, nom: true, ville: true, pays: { select: { code: true, nom: true } } },
      },
    },
  },
} as const satisfies Prisma.CandidatureSelect;

export type CandidatureVue = Prisma.CandidatureGetPayload<{ select: typeof SELECTION }>;

export interface Acteur {
  id: string;
  role: Role;
}

const MESSAGES: Partial<Record<StatutCandidature, string>> = {
  SOUMISE: 'Une de vos candidatures a été déposée auprès de l’université.',
  ACCEPTEE: 'Bonne nouvelle : une université a accepté votre candidature.',
  LISTE_ATTENTE: 'Une de vos candidatures a été placée sur liste d’attente.',
  REFUSEE: 'Une université a refusé une de vos candidatures.',
  RETIREE: 'Une de vos candidatures a été retirée.',
};

/** Statuts de dossier où l'on prépare et dépose des candidatures. */
const PREPARATION: Parameters<typeof exigerStatutDossier>[1] = [
  'CANDIDATURES_EN_COURS',
  'ATTENTE_REPONSES',
];
/** Statuts de dossier où les universités répondent (CHOIX_OFFRE : une liste d'attente peut encore évoluer). */
const REPONSES: Parameters<typeof exigerStatutDossier>[1] = ['ATTENTE_REPONSES', 'CHOIX_OFFRE'];

@Injectable()
export class CandidaturesService {
  private readonly logger = new Logger('Candidatures');

  constructor(
    private readonly prisma: PrismaService,
    private readonly dossiers: DossierService,
    private readonly fichiers: FichiersDossier,
    @Inject(FILE_EMAILS) private readonly emails: FileEmails,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  lister(dossierId: string): Promise<CandidatureVue[]> {
    return this.prisma.candidature.findMany({
      where: { dossierId },
      select: SELECTION,
      orderBy: [{ id: 'asc' }],
    });
  }

  /** Ajoute une candidature à un programme du catalogue. Une seule par programme et par dossier. */
  async ajouter(dossierId: string, programmeId: string, acteur: Acteur, adresseIP?: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const dossier = await verrouillerDossier(tx, dossierId);
        exigerStatutDossier(dossier, PREPARATION, 'Ajouter une candidature');
        const programme = await tx.programme.findUnique({
          where: { id: programmeId },
          select: { id: true },
        });
        if (!programme) {
          throw new ErreurMetier(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'DONNEES_INVALIDES',
            'Programme inconnu',
            { champs: ['programmeId'] },
          );
        }
        const cree = await tx.candidature.create({
          data: { dossierId, programmeId },
          select: SELECTION,
        });
        await tx.journalAudit.create({
          data: {
            action: 'CANDIDATURE_CREEE',
            entite: 'Candidature',
            entiteId: cree.id,
            acteurId: acteur.id,
            adresseIP,
          },
        });
        return cree;
      });
    } catch (erreur) {
      if (estDoublon(erreur)) {
        throw new ErreurMetier(
          HttpStatus.CONFLICT,
          'CONFLIT',
          'Une candidature existe déjà pour ce programme',
        );
      }
      throw erreur;
    }
  }

  /**
   * Change le statut d'une candidature (transition vérifiée avant toute écriture). Pour une réponse de
   * l'université, le conseiller peut joindre la lettre : elle devient un document du dossier.
   * Candidature, journal d'audit et éventuel changement de statut du dossier sont écrits dans une
   * même transaction.
   */
  async mettreAJour(
    dossierId: string,
    candidatureId: string,
    vers: StatutCandidature,
    fichier: Buffer | undefined,
    acteur: Acteur,
    adresseIP?: string,
  ): Promise<CandidatureVue> {
    // L'étudiant peut retirer une candidature ; le reste est le travail du conseiller.
    if (acteur.role === 'ETUDIANT' && vers !== 'RETIREE') {
      throw new ErreurMetier(
        HttpStatus.FORBIDDEN,
        'ACCES_REFUSE',
        'Seul votre conseiller peut effectuer ce changement',
      );
    }
    if (fichier && !REPONSES_UNIVERSITE.includes(vers)) {
      throw new ErreurMetier(
        HttpStatus.BAD_REQUEST,
        'DONNEES_INVALIDES',
        'Une pièce jointe n’accompagne qu’une réponse de l’université',
        { champs: ['fichier'] },
      );
    }
    const depot = fichier ? await this.fichiers.deposer(dossierId, fichier) : undefined;

    let resultat: { vue: CandidatureVue; reference: string; dossierApres: string };
    try {
      resultat = await this.prisma.$transaction(async (tx) => {
        const dossier = await verrouillerDossier(tx, dossierId);
        const candidature = await tx.candidature.findFirst({
          where: { id: candidatureId, dossierId },
          select: { id: true, statut: true, offreChoisie: true },
        });
        if (!candidature) {
          throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Candidature introuvable');
        }
        if (!estTransitionCandidatureAutorisee(candidature.statut, vers)) {
          throw new ErreurMetier(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'TRANSITION_INTERDITE',
            `Transition interdite : ${candidature.statut} → ${vers}`,
          );
        }
        if (vers === 'SOUMISE') exigerStatutDossier(dossier, PREPARATION, 'Soumettre');
        else if (vers === 'RETIREE') {
          exigerStatutDossier(dossier, [...PREPARATION, 'CHOIX_OFFRE'], 'Retirer une candidature');
          if (candidature.offreChoisie) {
            throw new ErreurMetier(
              HttpStatus.UNPROCESSABLE_ENTITY,
              'ETAPE_INCOMPATIBLE',
              'L’offre choisie ne peut pas être retirée',
            );
          }
        } else exigerStatutDossier(dossier, REPONSES, 'Enregistrer la réponse');

        let documentReponseId: string | undefined;
        if (depot) {
          const document = await tx.document.create({
            data: {
              type: 'LETTRE_ADMISSION',
              statut: 'VALIDE', // pièce remise par l'agence, pas à valider
              version: 1,
              cheminStockage: depot.cle,
              dateUpload: new Date(),
              dossierId,
            },
            select: { id: true },
          });
          documentReponseId = document.id;
        }
        const maintenant = new Date();
        await tx.candidature.update({
          where: { id: candidatureId },
          data: {
            statut: vers,
            ...(vers === 'SOUMISE' ? { dateSoumission: maintenant } : {}),
            ...(REPONSES_UNIVERSITE.includes(vers) ? { dateReponse: maintenant } : {}),
            ...(documentReponseId ? { documentReponseId } : {}),
          },
        });
        await tx.journalAudit.create({
          data: {
            action: `CANDIDATURE_${vers}`,
            entite: 'Candidature',
            entiteId: candidatureId,
            acteurId: acteur.id,
            adresseIP,
          },
        });
        await this.evaluerDossier(tx, dossierId, dossier.statut, acteur.id);

        const vue = await tx.candidature.findUniqueOrThrow({
          where: { id: candidatureId },
          select: SELECTION,
        });
        const apres = await tx.dossier.findUniqueOrThrow({
          where: { id: dossierId },
          select: { statut: true },
        });
        return { vue, reference: dossier.reference, dossierApres: apres.statut };
      });
    } catch (erreur) {
      if (depot) await this.fichiers.retirer(depot.cle);
      throw erreur;
    }

    const message = MESSAGES[vers];
    if (message && acteur.role !== 'ETUDIANT') {
      await this.prevenirEtudiant(dossierId, resultat.reference, message);
    }
    return resultat.vue;
  }

  /**
   * Choix de l'offre : une candidature ACCEPTEE devient l'offre choisie (une seule par dossier), la
   * demande de visa est ouverte avec sa checklist, et le dossier passe à VISA_EN_COURS.
   */
  async choisirOffre(
    dossierId: string,
    candidatureId: string,
    acteur: Acteur,
    adresseIP?: string,
  ): Promise<CandidatureVue> {
    return this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      exigerStatutDossier(dossier, ['CHOIX_OFFRE'], 'Choisir une offre');
      const candidature = await tx.candidature.findFirst({
        where: { id: candidatureId, dossierId },
        select: { id: true, statut: true },
      });
      if (!candidature) {
        throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Candidature introuvable');
      }
      if (candidature.statut !== 'ACCEPTEE') {
        throw new ErreurMetier(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'TRANSITION_INTERDITE',
          'Seule une candidature acceptée peut être choisie',
        );
      }
      await tx.candidature.updateMany({
        where: { dossierId, offreChoisie: true },
        data: { offreChoisie: false },
      });
      await tx.candidature.update({ where: { id: candidatureId }, data: { offreChoisie: true } });
      await tx.visa.create({
        data: {
          dossierId,
          candidatureId,
          tentative: 1,
          etapes: { create: ETAPES_VISA_PAR_DEFAUT.map((libelle) => ({ libelle })) },
        },
      });
      await tx.journalAudit.create({
        data: {
          action: 'OFFRE_CHOISIE',
          entite: 'Candidature',
          entiteId: candidatureId,
          acteurId: acteur.id,
          adresseIP,
        },
      });
      await this.dossiers.changerStatut(
        { dossierId, vers: 'VISA_EN_COURS', auteurId: acteur.id, motif: 'Offre choisie' },
        tx,
      );
      return tx.candidature.findUniqueOrThrow({ where: { id: candidatureId }, select: SELECTION });
    });
  }

  /**
   * Fait avancer le dossier d'après l'ensemble des candidatures (séquence « mise à jour d'une candidature ») :
   *  - CANDIDATURES_EN_COURS → ATTENTE_REPONSES quand aucune candidature n'est plus en préparation ;
   *  - ATTENTE_REPONSES → CHOIX_OFFRE quand toutes les réponses sont reçues et qu'il y a une acceptation,
   *    → REFUSE s'il n'y a ni acceptation ni liste d'attente.
   */
  private async evaluerDossier(
    tx: Prisma.TransactionClient,
    dossierId: string,
    statut: string,
    auteurId: string,
  ): Promise<void> {
    const candidatures = await tx.candidature.findMany({
      where: { dossierId, statut: { not: 'RETIREE' } },
      select: { statut: true },
    });
    const nombre = (...statuts: StatutCandidature[]) =>
      candidatures.filter((c) => statuts.includes(c.statut)).length;

    if (statut === 'CANDIDATURES_EN_COURS') {
      if (candidatures.length > 0 && nombre('EN_PREPARATION') === 0) {
        await this.dossiers.changerStatut(
          { dossierId, vers: 'ATTENTE_REPONSES', auteurId, motif: 'Candidatures soumises' },
          tx,
        );
      }
      return;
    }
    if (statut !== 'ATTENTE_REPONSES') return;
    if (nombre('EN_PREPARATION', 'SOUMISE') > 0) return; // des réponses sont encore attendues
    if (nombre('ACCEPTEE') > 0) {
      await this.dossiers.changerStatut(
        { dossierId, vers: 'CHOIX_OFFRE', auteurId, motif: 'Toutes les réponses sont reçues' },
        tx,
      );
    } else if (nombre('LISTE_ATTENTE') === 0) {
      await this.dossiers.changerStatut(
        { dossierId, vers: 'REFUSE', auteurId, motif: 'Aucune université n’a accepté' },
        tx,
      );
    }
  }

  private async prevenirEtudiant(dossierId: string, reference: string, message: string) {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id: dossierId },
      select: { etudiant: { select: { utilisateur: { select: { email: true, prenom: true } } } } },
    });
    const etudiant = dossier?.etudiant.utilisateur;
    if (!etudiant) return;
    await planifierEmail(
      this.emails,
      this.logger,
      'candidature-mise-a-jour',
      emailMiseAJourDossier(
        etudiant.email,
        etudiant.prenom,
        reference,
        message,
        `${this.config.WEB_URL}/etudiant/candidatures`,
      ),
    );
  }
}
