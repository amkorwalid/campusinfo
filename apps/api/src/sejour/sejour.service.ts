import { type Prisma } from '@campusinfo/db';
import {
  estTransitionDemandeAutorisee,
  type Role,
  type StatutDemande,
  type StatutDossier,
} from '@campusinfo/shared';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ErreurMetier } from '../commun/erreurs.ts';
import { CONFIG, type Config } from '../config/config.ts';
import { exigerStatutDossier, verrouillerDossier } from '../dossiers/verrou.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { emailMiseAJourDossier } from '../notifications/emails.ts';
import { FILE_EMAILS, type FileEmails, planifierEmail } from '../notifications/file-emails.ts';

/** Logement et accueil se demandent une fois l'offre choisie, jusqu'au départ. */
const STATUTS_DEMANDE: readonly StatutDossier[] = [
  'CHOIX_OFFRE',
  'VISA_EN_COURS',
  'VISA_REFUSE',
  'PREPARATION_DEPART',
];

export interface DemandeLogement {
  ville: string;
  budgetMax?: number | null;
}
export interface DemandeAccueil {
  numeroVol?: string | null;
  dateArrivee?: string | null;
}
export interface TraitementDemande {
  statut: StatutDemande;
  optionChoisie?: string;
}
interface Acteur {
  id: string;
  role: Role;
}

const MESSAGES: Record<StatutDemande, string> = {
  DEMANDEE: 'Votre demande a été enregistrée.',
  EN_COURS: 'Votre conseiller a commencé à traiter votre demande.',
  CONFIRMEE: 'Votre demande est confirmée.',
  ANNULEE: 'Votre demande a été annulée.',
};

const introuvable = (nom: string) =>
  new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', `${nom} introuvable`);

/** Demandes de logement et d'accueil à l'aéroport : posées par l'étudiant, traitées par le conseiller. */
@Injectable()
export class SejourService {
  private readonly logger = new Logger('Sejour');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_EMAILS) private readonly emails: FileEmails,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async lireLogement(dossierId: string) {
    const logement = await this.prisma.logement.findUnique({ where: { dossierId } });
    if (!logement) throw introuvable('Demande de logement');
    return logement;
  }

  async lireAccueil(dossierId: string) {
    const accueil = await this.prisma.accueilAeroport.findUnique({ where: { dossierId } });
    if (!accueil) throw introuvable('Demande d’accueil');
    return accueil;
  }

  /**
   * Crée ou modifie la demande de logement. Modifiable tant qu'elle est DEMANDEE ; une demande
   * ANNULEE peut être refaite (elle repasse à DEMANDEE).
   */
  async demanderLogement(dossierId: string, donnees: DemandeLogement, acteur: Acteur) {
    return this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      exigerStatutDossier(dossier, STATUTS_DEMANDE, 'Demander un logement');
      const existant = await tx.logement.findUnique({ where: { dossierId } });
      this.exigerModifiable(existant?.statut);
      const data = { ville: donnees.ville, budgetMax: donnees.budgetMax ?? null };
      const cree = await tx.logement.upsert({
        where: { dossierId },
        create: { ...data, dossierId },
        update: { ...data, statut: 'DEMANDEE', optionChoisie: null },
      });
      await this.auditer(tx, existant ? 'LOGEMENT_MODIFIE' : 'LOGEMENT_DEMANDE', cree.id, acteur);
      return cree;
    });
  }

  async demanderAccueil(dossierId: string, donnees: DemandeAccueil, acteur: Acteur) {
    return this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      exigerStatutDossier(dossier, STATUTS_DEMANDE, 'Demander un accueil à l’aéroport');
      const existant = await tx.accueilAeroport.findUnique({ where: { dossierId } });
      this.exigerModifiable(existant?.statut);
      const data = {
        numeroVol: donnees.numeroVol ?? null,
        dateArrivee: donnees.dateArrivee ? new Date(donnees.dateArrivee) : null,
      };
      const cree = await tx.accueilAeroport.upsert({
        where: { dossierId },
        create: { ...data, dossierId },
        update: { ...data, statut: 'DEMANDEE' },
      });
      await this.auditer(tx, existant ? 'ACCUEIL_MODIFIE' : 'ACCUEIL_DEMANDE', cree.id, acteur);
      return cree;
    });
  }

  /** Le conseiller traite la demande ; l'étudiant ne peut que l'annuler. */
  async traiterLogement(dossierId: string, traitement: TraitementDemande, acteur: Acteur) {
    this.exigerDroit(traitement, acteur);
    const resultat = await this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      const existant = await tx.logement.findUnique({ where: { dossierId } });
      if (!existant) throw introuvable('Demande de logement');
      this.exigerTransition(existant.statut, traitement);
      const maj = await tx.logement.update({
        where: { dossierId },
        data: {
          statut: traitement.statut,
          optionChoisie: traitement.optionChoisie?.trim() || existant.optionChoisie,
        },
      });
      await this.auditer(tx, `LOGEMENT_${traitement.statut}`, maj.id, acteur);
      return { maj, reference: dossier.reference };
    });
    await this.prevenirEtudiant(
      dossierId,
      resultat.reference,
      'Logement',
      traitement.statut,
      acteur,
    );
    return resultat.maj;
  }

  async traiterAccueil(dossierId: string, traitement: TraitementDemande, acteur: Acteur) {
    this.exigerDroit(traitement, acteur);
    const resultat = await this.prisma.$transaction(async (tx) => {
      const dossier = await verrouillerDossier(tx, dossierId);
      const existant = await tx.accueilAeroport.findUnique({ where: { dossierId } });
      if (!existant) throw introuvable('Demande d’accueil');
      this.exigerTransition(existant.statut, traitement);
      const maj = await tx.accueilAeroport.update({
        where: { dossierId },
        data: { statut: traitement.statut },
      });
      await this.auditer(tx, `ACCUEIL_${traitement.statut}`, maj.id, acteur);
      return { maj, reference: dossier.reference };
    });
    await this.prevenirEtudiant(
      dossierId,
      resultat.reference,
      'Accueil à l’aéroport',
      traitement.statut,
      acteur,
    );
    return resultat.maj;
  }

  // ---------- Internes ----------

  private exigerModifiable(statut: StatutDemande | undefined): void {
    if (statut && statut !== 'DEMANDEE' && statut !== 'ANNULEE') {
      throw new ErreurMetier(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'ETAPE_INCOMPATIBLE',
        'Cette demande est déjà prise en charge : contactez votre conseiller pour la modifier',
      );
    }
  }

  private exigerDroit(traitement: TraitementDemande, acteur: Acteur): void {
    if (acteur.role === 'ETUDIANT' && traitement.statut !== 'ANNULEE') {
      throw new ErreurMetier(
        HttpStatus.FORBIDDEN,
        'ACCES_REFUSE',
        'Seul votre conseiller peut traiter cette demande',
      );
    }
  }

  private exigerTransition(depuis: StatutDemande, traitement: TraitementDemande): void {
    if (!estTransitionDemandeAutorisee(depuis, traitement.statut)) {
      throw new ErreurMetier(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'TRANSITION_INTERDITE',
        `Transition interdite : ${depuis} → ${traitement.statut}`,
      );
    }
  }

  private auditer(tx: Prisma.TransactionClient, action: string, entiteId: string, acteur: Acteur) {
    return tx.journalAudit.create({
      data: {
        action,
        entite: action.startsWith('LOGEMENT') ? 'Logement' : 'AccueilAeroport',
        entiteId,
        acteurId: acteur.id,
      },
    });
  }

  private async prevenirEtudiant(
    dossierId: string,
    reference: string,
    objet: string,
    statut: StatutDemande,
    acteur: Acteur,
  ) {
    if (acteur.role === 'ETUDIANT') return; // il connaît sa propre action
    const dossier = await this.prisma.dossier.findUnique({
      where: { id: dossierId },
      select: { etudiant: { select: { utilisateur: { select: { email: true, prenom: true } } } } },
    });
    const etudiant = dossier?.etudiant.utilisateur;
    if (!etudiant) return;
    await planifierEmail(
      this.emails,
      this.logger,
      'sejour-mise-a-jour',
      emailMiseAJourDossier(
        etudiant.email,
        etudiant.prenom,
        reference,
        `${objet} : ${MESSAGES[statut]}`,
        `${this.config.WEB_URL}/etudiant/logement`,
      ),
    );
  }
}
