import { type Prisma } from '@campusinfo/db';
import {
  estTransitionVisaAutorisee,
  ETAPES_VISA_PAR_DEFAUT,
  type StatutVisa,
} from '@campusinfo/shared';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ErreurMetier } from '../commun/erreurs.ts';
import { CONFIG, type Config } from '../config/config.ts';
import { DossierService } from '../dossiers/dossier.service.ts';
import { exigerStatutDossier, verrouillerDossier } from '../dossiers/verrou.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { emailMiseAJourDossier } from '../notifications/emails.ts';
import { FILE_EMAILS, type FileEmails, planifierEmail } from '../notifications/file-emails.ts';

const SELECTION = {
  id: true,
  statut: true,
  tentative: true,
  dateDepot: true,
  dateDecision: true,
  motifRefus: true,
  candidatureId: true,
  etapes: {
    select: { id: true, libelle: true, faite: true, echeance: true },
    orderBy: { id: 'asc' },
  },
} as const satisfies Prisma.VisaSelect;

export type VisaVu = Prisma.VisaGetPayload<{ select: typeof SELECTION }>;

export interface MiseAJourVisa {
  statut?: StatutVisa;
  motifRefus?: string;
  dateDepot?: string;
  dateDecision?: string;
}

const refus = (code: 'TRANSITION_INTERDITE' | 'MOTIF_REQUIS' | 'ETAPE_INCOMPATIBLE', msg: string) =>
  new ErreurMetier(HttpStatus.UNPROCESSABLE_ENTITY, code, msg);

const introuvable = (nom: string) =>
  new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', `${nom} introuvable`);

const jour = (iso: string | undefined): Date | undefined =>
  iso ? new Date(`${iso}T00:00:00.000Z`) : undefined;

const MESSAGES: Partial<Record<StatutVisa, string>> = {
  DEPOSE: 'Votre dossier de visa a été déposé.',
  ACCORDE: 'Bonne nouvelle : votre visa est accordé !',
  REFUSE: 'Votre demande de visa a été refusée. Votre conseiller vous contactera pour la suite.',
  RECOURS: 'Un recours a été engagé après le refus de votre visa.',
};

/**
 * Procédure de visa : une ligne Visa par tentative, avec sa checklist d'étapes. Le visa pilote le
 * dossier : accordé → PREPARATION_DEPART, refusé → VISA_REFUSE, recours ou nouvelle tentative → VISA_EN_COURS.
 */
@Injectable()
export class VisaService {
  private readonly logger = new Logger('Visa');

  constructor(
    private readonly prisma: PrismaService,
    private readonly dossiers: DossierService,
    @Inject(FILE_EMAILS) private readonly emails: FileEmails,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  lister(dossierId: string): Promise<VisaVu[]> {
    return this.prisma.visa.findMany({
      where: { dossierId },
      select: SELECTION,
      orderBy: { tentative: 'asc' },
    });
  }

  /** Change le statut du visa de la dernière tentative et fait avancer le dossier. */
  async mettreAJour(
    dossierId: string,
    visaId: string,
    donnees: MiseAJourVisa,
    acteurId: string,
    adresseIP?: string,
  ): Promise<VisaVu> {
    const resultat = await this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      const visa = await tx.visa.findFirst({
        where: { id: visaId, dossierId },
        select: { id: true, statut: true, tentative: true },
      });
      if (!visa) throw introuvable('Visa');
      const derniere = await tx.visa.findFirst({
        where: { dossierId },
        orderBy: { tentative: 'desc' },
        select: { id: true },
      });
      if (derniere?.id !== visa.id) {
        throw refus('ETAPE_INCOMPATIBLE', 'Seule la dernière tentative de visa peut être modifiée');
      }

      const vers = donnees.statut;
      const maintenant = new Date();
      const data: Prisma.VisaUpdateInput = {};
      if (vers && vers !== visa.statut) {
        if (!estTransitionVisaAutorisee(visa.statut, vers)) {
          throw refus('TRANSITION_INTERDITE', `Transition interdite : ${visa.statut} → ${vers}`);
        }
        const motif = donnees.motifRefus?.trim();
        switch (vers) {
          case 'DEPOSE':
            exigerStatutDossier(dossier, ['VISA_EN_COURS'], 'Déposer le visa');
            data.dateDepot = jour(donnees.dateDepot) ?? maintenant;
            break;
          case 'ACCORDE':
            exigerStatutDossier(dossier, ['VISA_EN_COURS'], 'Accorder le visa');
            data.dateDecision = jour(donnees.dateDecision) ?? maintenant;
            data.motifRefus = null;
            await this.dossiers.changerStatut(
              { dossierId, vers: 'PREPARATION_DEPART', auteurId: acteurId, motif: 'Visa accordé' },
              tx,
            );
            break;
          case 'REFUSE':
            exigerStatutDossier(dossier, ['VISA_EN_COURS'], 'Enregistrer le refus de visa');
            if (!motif)
              throw refus('MOTIF_REQUIS', 'Un motif est obligatoire pour un refus de visa');
            data.motifRefus = motif;
            data.dateDecision = jour(donnees.dateDecision) ?? maintenant;
            await this.dossiers.changerStatut(
              { dossierId, vers: 'VISA_REFUSE', auteurId: acteurId, motif },
              tx,
            );
            break;
          case 'RECOURS':
            exigerStatutDossier(dossier, ['VISA_REFUSE'], 'Engager un recours');
            await this.dossiers.changerStatut(
              { dossierId, vers: 'VISA_EN_COURS', auteurId: acteurId, motif: 'Recours' },
              tx,
            );
            break;
          default:
            break;
        }
        data.statut = vers;
        await tx.journalAudit.create({
          data: {
            action: `VISA_${vers}`,
            entite: 'Visa',
            entiteId: visa.id,
            acteurId,
            adresseIP,
          },
        });
      } else if (donnees.dateDepot || donnees.dateDecision) {
        // Correction d'une date sans changer de statut.
        data.dateDepot = jour(donnees.dateDepot);
        data.dateDecision = jour(donnees.dateDecision);
      }
      await tx.visa.update({ where: { id: visa.id }, data });
      return {
        vue: await tx.visa.findUniqueOrThrow({ where: { id: visa.id }, select: SELECTION }),
        reference: dossier.reference,
      };
    });

    const message = donnees.statut ? MESSAGES[donnees.statut] : undefined;
    if (message) await this.prevenirEtudiant(dossierId, resultat.reference, message);
    return resultat.vue;
  }

  /** Nouvelle demande après un refus : tentative n+1, avec sa checklist ; le dossier repasse à VISA_EN_COURS. */
  async nouvelleTentative(
    dossierId: string,
    acteurId: string,
    adresseIP?: string,
  ): Promise<VisaVu> {
    return this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      exigerStatutDossier(dossier, ['VISA_REFUSE'], 'Déposer une nouvelle demande de visa');
      const derniere = await tx.visa.findFirst({
        where: { dossierId },
        orderBy: { tentative: 'desc' },
        select: { statut: true, tentative: true, candidatureId: true },
      });
      if (derniere?.statut !== 'REFUSE') {
        throw refus('ETAPE_INCOMPATIBLE', 'La dernière demande de visa n’est pas refusée');
      }
      const cree = await tx.visa.create({
        data: {
          dossierId,
          candidatureId: derniere.candidatureId,
          tentative: derniere.tentative + 1,
          etapes: { create: ETAPES_VISA_PAR_DEFAUT.map((libelle) => ({ libelle })) },
        },
        select: SELECTION,
      });
      await tx.journalAudit.create({
        data: {
          action: 'VISA_NOUVELLE_TENTATIVE',
          entite: 'Visa',
          entiteId: cree.id,
          acteurId,
          adresseIP,
        },
      });
      await this.dossiers.changerStatut(
        { dossierId, vers: 'VISA_EN_COURS', auteurId: acteurId, motif: 'Nouvelle demande de visa' },
        tx,
      );
      return cree;
    });
  }

  // ---------- Étapes de la checklist ----------

  async ajouterEtape(
    dossierId: string,
    visaId: string,
    donnees: { libelle: string; echeance?: string },
  ): Promise<VisaVu> {
    await this.visaDuDossier(dossierId, visaId);
    await this.prisma.etapeVisa.create({
      data: { visaId, libelle: donnees.libelle, echeance: jour(donnees.echeance) },
    });
    return this.lireVisa(visaId);
  }

  async modifierEtape(
    dossierId: string,
    visaId: string,
    etapeId: string,
    donnees: { libelle?: string; faite?: boolean; echeance?: string | null },
  ): Promise<VisaVu> {
    await this.visaDuDossier(dossierId, visaId);
    const etape = await this.prisma.etapeVisa.findFirst({
      where: { id: etapeId, visaId },
      select: { id: true },
    });
    if (!etape) throw introuvable('Étape');
    await this.prisma.etapeVisa.update({
      where: { id: etapeId },
      data: {
        libelle: donnees.libelle,
        faite: donnees.faite,
        echeance: donnees.echeance === null ? null : jour(donnees.echeance),
      },
    });
    return this.lireVisa(visaId);
  }

  async supprimerEtape(dossierId: string, visaId: string, etapeId: string): Promise<void> {
    await this.visaDuDossier(dossierId, visaId);
    const { count } = await this.prisma.etapeVisa.deleteMany({ where: { id: etapeId, visaId } });
    if (count === 0) throw introuvable('Étape');
  }

  // ---------- Internes ----------

  /** Un visa du dossier, sinon 404 : l'identifiant d'un autre dossier ne révèle rien. */
  private async visaDuDossier(dossierId: string, visaId: string): Promise<void> {
    const visa = await this.prisma.visa.findFirst({
      where: { id: visaId, dossierId },
      select: { id: true },
    });
    if (!visa) throw introuvable('Visa');
  }

  private lireVisa(visaId: string): Promise<VisaVu> {
    return this.prisma.visa.findUniqueOrThrow({ where: { id: visaId }, select: SELECTION });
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
      'visa-mise-a-jour',
      emailMiseAJourDossier(
        etudiant.email,
        etudiant.prenom,
        reference,
        message,
        `${this.config.WEB_URL}/etudiant/visa`,
      ),
    );
  }
}
