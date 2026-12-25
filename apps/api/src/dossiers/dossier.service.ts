import { type Prisma, prochaineReferenceDossier } from '@campusinfo/db';
import {
  ciblesAutorisees,
  estTransitionAutorisee,
  type StatutDossier,
  statutsAvecMotifObligatoire,
} from '@campusinfo/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { estDoublon } from '../commun/prisma.ts';
import { PrismaService } from '../infra/prisma.service.ts';

/** Champs d'un dossier visibles par ceux qui y ont accès. */
const SELECTION = {
  id: true,
  reference: true,
  statut: true,
  anneeAcademique: true,
  dateOuverture: true,
  dateCloture: true,
  etudiant: { select: { utilisateur: { select: { id: true, prenom: true, nom: true } } } },
  conseiller: { select: { utilisateur: { select: { id: true, prenom: true, nom: true } } } },
} as const satisfies Prisma.DossierSelect;

const presenter = ({
  etudiant,
  conseiller,
  statut,
  ...dossier
}: Prisma.DossierGetPayload<{ select: typeof SELECTION }>) => ({
  ...dossier,
  statut,
  etudiant: etudiant.utilisateur,
  conseiller: conseiller?.utilisateur ?? null,
  transitionsPossibles: [...ciblesAutorisees(statut)],
});

export type DossierVu = ReturnType<typeof presenter>;

/** Demande de changement de statut. `motif` est obligatoire pour SUSPENDU et ANNULE. */
export interface DemandeChangementStatut {
  dossierId: string;
  vers: StatutDossier;
  auteurId: string;
  motif?: string | null;
}

const refusTransition = (message: string) =>
  new ErreurMetier(HttpStatus.UNPROCESSABLE_ENTITY, 'TRANSITION_INTERDITE', message);

/**
 * Dossiers : création, lecture, assignation et machine à états.
 * `changerStatut()` est le seul point d'entrée des transitions (CLAUDE.md) : aucun autre code
 * n'écrit `Dossier.statut`.
 */
@Injectable()
export class DossierService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Ouvre le dossier PROSPECT d'un étudiant qui s'inscrit, dans la transaction de l'inscription.
   * L'historique commence par « null → PROSPECT », auteur : l'étudiant (ÉCART documenté dans le schéma).
   */
  async creerALInscription(tx: Prisma.TransactionClient, etudiantId: string): Promise<string> {
    const dossier = await tx.dossier.create({
      data: { reference: await prochaineReferenceDossier(tx), etudiantId, statut: 'PROSPECT' },
    });
    await tx.historiqueStatut.create({
      data: { dossierId: dossier.id, ancien: null, nouveau: 'PROSPECT', auteurId: etudiantId },
    });
    return dossier.id;
  }

  /**
   * Nouveau dossier d'un étudiant qui a déjà un dossier. Un seul dossier actif par étudiant :
   * refusé tant que l'ancien n'est pas ARCHIVE (la base l'impose aussi, par un index partiel).
   */
  async ouvrirNouveauDossier(etudiantId: string): Promise<DossierVu> {
    const dejaActif = () =>
      new ErreurMetier(
        HttpStatus.CONFLICT,
        'DOSSIER_ACTIF_EXISTANT',
        'Un dossier est déjà en cours pour cet étudiant',
      );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const actif = await tx.dossier.findFirst({
          where: { etudiantId, statut: { not: 'ARCHIVE' } },
          select: { id: true },
        });
        if (actif) throw dejaActif();
        const id = await this.creerALInscription(tx, etudiantId);
        return presenter(await tx.dossier.findUniqueOrThrow({ where: { id }, select: SELECTION }));
      });
    } catch (erreur) {
      if (estDoublon(erreur)) throw dejaActif();
      throw erreur;
    }
  }

  /** Dossiers visibles : les siens (étudiant), ses assignés (conseiller), tous (administrateur). */
  async lister(utilisateur: UtilisateurConnecte): Promise<DossierVu[]> {
    const where: Prisma.DossierWhereInput =
      utilisateur.role === 'ADMINISTRATEUR'
        ? {}
        : utilisateur.role === 'CONSEILLER'
          ? { conseillerId: utilisateur.id }
          : { etudiantId: utilisateur.id };
    const dossiers = await this.prisma.dossier.findMany({
      where,
      select: SELECTION,
      orderBy: { dateOuverture: 'desc' },
    });
    return dossiers.map(presenter);
  }

  /** Lecture d'un dossier. L'accès est vérifié avant, par AccesDossierGuard. */
  async lire(dossierId: string): Promise<DossierVu> {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id: dossierId },
      select: SELECTION,
    });
    if (!dossier)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Dossier introuvable');
    return presenter(dossier);
  }

  /** Historique des statuts, du plus récent au plus ancien. */
  async historique(dossierId: string) {
    const lignes = await this.prisma.historiqueStatut.findMany({
      where: { dossierId },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        ancien: true,
        nouveau: true,
        motif: true,
        date: true,
        auteur: { select: { id: true, prenom: true, nom: true, role: true } },
      },
    });
    return lignes;
  }

  /**
   * Seul point d'entrée des changements de statut. Dans une transaction (celle de l'appelant si
   * `tx` est fourni, pour qu'un paiement, une validation de document… et la transition réussissent
   * ou échouent ensemble) :
   *  1. verrouille la ligne du dossier (deux transitions simultanées s'exécutent l'une après l'autre) ;
   *  2. vérifie la transition dans le graphe (diagramme d'états 10) : sinon 422 ;
   *  3. exige un motif pour SUSPENDU et ANNULE ;
   *  4. depuis SUSPENDU, n'autorise que le retour à l'état d'origine (ou ANNULE) ;
   *  5. écrit HistoriqueStatut (ancien, nouveau, motif, auteur, date).
   */
  async changerStatut(
    demande: DemandeChangementStatut,
    tx?: Prisma.TransactionClient,
  ): Promise<{ ancien: StatutDossier; nouveau: StatutDossier }> {
    if (!tx) return this.prisma.$transaction((t) => this.changerStatut(demande, t));

    const { dossierId, vers, auteurId } = demande;
    const motif = demande.motif?.trim() || null;

    const [verrou] = await tx.$queryRaw<{ statut: StatutDossier; conseillerId: string | null }[]>`
      SELECT "statut", "conseillerId" FROM "Dossier" WHERE "id" = ${dossierId}::uuid FOR UPDATE`;
    if (!verrou) throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Dossier introuvable');
    const ancien = verrou.statut;

    if (!estTransitionAutorisee(ancien, vers)) {
      throw refusTransition(`Transition interdite : ${ancien} → ${vers}`);
    }
    if (statutsAvecMotifObligatoire.includes(vers) && !motif) {
      throw new ErreurMetier(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'MOTIF_REQUIS',
        `Un motif est obligatoire pour passer à ${vers}`,
      );
    }
    if (vers === 'RECOMMANDATIONS_PROPOSEES' && !verrou.conseillerId) {
      throw new ErreurMetier(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'CONSEILLER_REQUIS',
        'Un conseiller doit être assigné avant de proposer des recommandations',
      );
    }
    if (ancien === 'SUSPENDU' && vers !== 'ANNULE') {
      const suspension = await tx.historiqueStatut.findFirst({
        where: { dossierId, nouveau: 'SUSPENDU' },
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        select: { ancien: true },
      });
      if (suspension?.ancien !== vers) {
        throw refusTransition(
          `Un dossier suspendu revient à son état d'origine (${suspension?.ancien ?? 'inconnu'}), pas à ${vers}`,
        );
      }
    }

    const maintenant = new Date();
    await tx.dossier.update({
      where: { id: dossierId },
      data: { statut: vers, ...(vers === 'ARCHIVE' ? { dateCloture: maintenant } : {}) },
    });
    await tx.historiqueStatut.create({
      data: { dossierId, ancien, nouveau: vers, motif, auteurId, date: maintenant },
    });
    return { ancien, nouveau: vers };
  }

  /**
   * Assigne ou réassigne le dossier à un conseiller (l'administrateur est aussi conseiller).
   * Le compte doit être actif. Tracé dans le journal d'audit : c'est un changement de droits d'accès.
   */
  async assigner(
    dossierId: string,
    conseillerId: string,
    acteur: UtilisateurConnecte,
    adresseIP?: string,
  ): Promise<DossierVu> {
    const conseiller = await this.prisma.conseiller.findFirst({
      where: { utilisateurId: conseillerId, utilisateur: { statutCompte: 'ACTIF' } },
      select: { utilisateurId: true },
    });
    if (!conseiller) {
      throw new ErreurMetier(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'CONSEILLER_INVALIDE',
        'Ce conseiller n’existe pas ou son compte n’est pas actif',
      );
    }
    const dossier = await this.prisma.$transaction(async (tx) => {
      const [verrou] = await tx.$queryRaw<{ statut: StatutDossier; conseillerId: string | null }[]>`
        SELECT "statut", "conseillerId" FROM "Dossier" WHERE "id" = ${dossierId}::uuid FOR UPDATE`;
      if (!verrou)
        throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Dossier introuvable');
      if (verrou.statut === 'ARCHIVE') {
        throw refusTransition('Un dossier archivé ne peut plus être assigné');
      }
      const maj = await tx.dossier.update({
        where: { id: dossierId },
        data: { conseillerId },
        select: SELECTION,
      });
      // Bilan déjà soumis en attendant un conseiller : l'assignation lance l'étape des recommandations.
      if (verrou.statut === 'BILAN_EN_COURS') {
        const bilan = await tx.bilanOrientation.findUnique({ where: { dossierId } });
        if (bilan?.dateSoumission) {
          await this.changerStatut(
            {
              dossierId,
              vers: 'RECOMMANDATIONS_PROPOSEES',
              auteurId: acteur.id,
              motif: 'Conseiller assigné',
            },
            tx,
          );
        }
      }
      await tx.journalAudit.create({
        data: {
          action: verrou.conseillerId ? 'DOSSIER_REASSIGNE' : 'DOSSIER_ASSIGNE',
          entite: 'Dossier',
          entiteId: dossierId,
          acteurId: acteur.id,
          adresseIP,
        },
      });
      return maj;
    });
    return presenter(dossier);
  }
}
