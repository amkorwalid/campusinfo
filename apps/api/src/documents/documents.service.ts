import { randomUUID } from 'node:crypto';
import { type Prisma } from '@campusinfo/db';
import {
  DUREE_URL_SIGNEE_SECONDES,
  estTransitionDocumentAutorisee,
  STATUTS_ENVOI_POSSIBLE,
  type StatutDossier,
  TAILLE_MAX_DOCUMENT_OCTETS,
  type TypeDocument,
} from '@campusinfo/shared';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { z } from 'zod';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { CONFIG, type Config } from '../config/config.ts';
import { DossierService } from '../dossiers/dossier.service.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { emailDecisionDocument, emailNouveauDocument } from '../notifications/emails.ts';
import { FILE_EMAILS, type FileEmails, planifierEmail } from '../notifications/file-emails.ts';
import { STOCKAGE, type Stockage } from '../stockage/stockage.ts';
import { detecterTypeFichier, EXTENSION_PAR_TYPE } from '../stockage/type-fichier.ts';
import type { schemaDecisionDocument } from './schemas.ts';

/** Statuts de dossier où les documents ne bougent plus (annulé, archivé, suspendu pour impayé, refusé). */
const DOSSIER_FIGE: readonly StatutDossier[] = ['ANNULE', 'ARCHIVE', 'SUSPENDU', 'REFUSE'];

/**
 * Champs d'un document renvoyés à l'API. Jamais `cheminStockage` : la clé de stockage reste interne,
 * le fichier ne se consulte que par une URL signée (GET …/lien).
 */
const SELECTION = {
  id: true,
  type: true,
  statut: true,
  version: true,
  motifRejet: true,
  dateExpiration: true,
  dateUpload: true,
  documentRequisId: true,
  versionPrecedenteId: true,
  documentRequis: { select: { obligatoire: true, validiteJours: true, etape: true } },
} as const satisfies Prisma.DocumentSelect;

type LigneDocument = Prisma.DocumentGetPayload<{ select: typeof SELECTION }>;
export type DocumentVu = Omit<LigneDocument, 'versionPrecedenteId'> & {
  /** Versions plus anciennes (la plus récente d'abord), conservées. */
  anciennesVersions: Omit<LigneDocument, 'versionPrecedenteId' | 'documentRequis'>[];
};

interface NotificationConseiller {
  conseiller: { email: string; prenom: string };
  reference: string;
}

const refus = (code: 'TRANSITION_INTERDITE' | 'MOTIF_REQUIS' | 'DOSSIER_CLOS', message: string) =>
  new ErreurMetier(HttpStatus.UNPROCESSABLE_ENTITY, code, message);

const jourUtc = (date: Date): Date =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const ajouterJours = (date: Date, jours: number): Date =>
  new Date(jourUtc(date).getTime() + jours * 86_400_000);

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger('Documents');

  constructor(
    private readonly prisma: PrismaService,
    private readonly dossiers: DossierService,
    @Inject(STOCKAGE) private readonly stockage: Stockage,
    @Inject(FILE_EMAILS) private readonly emails: FileEmails,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  // ---------- Destination et checklist ----------

  /**
   * Choisit la destination du dossier et génère la checklist : une ligne EN_ATTENTE (version 0) par
   * document requis du pays. Idempotent. Si la destination change, les documents déjà envoyés sont
   * conservés et rattachés au nouveau pays quand il demande le même type ; les lignes vides du
   * pays précédent disparaissent.
   */
  async definirDestination(dossierId: string, paysId: string) {
    return this.prisma
      .$transaction(async (tx) => {
        const dossier = await this.verrouiller(tx, dossierId);
        if (DOSSIER_FIGE.includes(dossier.statut))
          throw refus('DOSSIER_CLOS', 'Ce dossier est clos');
        const pays = await tx.pays.findUnique({ where: { id: paysId }, select: { id: true } });
        if (!pays) {
          throw new ErreurMetier(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'DONNEES_INVALIDES',
            'Pays inconnu',
            {
              champs: ['paysId'],
            },
          );
        }
        await tx.dossier.update({ where: { id: dossierId }, data: { paysDestinationId: paysId } });
        await this.genererChecklist(tx, dossierId, paysId);
      })
      .then(() => this.lister(dossierId));
  }

  private async genererChecklist(tx: Prisma.TransactionClient, dossierId: string, paysId: string) {
    const requis = await tx.documentRequis.findMany({ where: { paysId } });
    const existants = await tx.document.findMany({
      where: { dossierId },
      select: {
        id: true,
        type: true,
        statut: true,
        version: true,
        cheminStockage: true,
        documentRequisId: true,
        versionSuivante: { select: { id: true } },
      },
    });
    const typesRequis = new Set(requis.map((r) => r.type));

    for (const r of requis) {
      const lignes = existants.filter((d) => d.type === r.type && d.type !== 'AUTRE');
      if (lignes.length === 0) {
        await tx.document.create({
          data: {
            type: r.type,
            statut: 'EN_ATTENTE',
            version: 0,
            dossierId,
            documentRequisId: r.id,
          },
        });
      } else {
        // Même type demandé par le nouveau pays : toute la chaîne de versions est rattachée.
        await tx.document.updateMany({
          where: { id: { in: lignes.map((l) => l.id) } },
          data: { documentRequisId: r.id },
        });
      }
    }
    // Lignes de l'ancien pays sans aucun fichier : supprimées. Les autres sont détachées du pays.
    const orphelines = existants.filter(
      (d) =>
        d.documentRequisId &&
        !typesRequis.has(d.type) &&
        d.version === 0 &&
        d.cheminStockage === null &&
        d.versionSuivante === null,
    );
    await tx.document.deleteMany({ where: { id: { in: orphelines.map((d) => d.id) } } });
    await tx.document.updateMany({
      where: {
        dossierId,
        documentRequisId: { not: null },
        type: { notIn: [...typesRequis] },
        id: { notIn: orphelines.map((d) => d.id) },
      },
      data: { documentRequisId: null },
    });
  }

  // ---------- Lecture ----------

  /** Checklist du dossier : une entrée par document (dernière version), avec les anciennes versions. */
  async lister(dossierId: string) {
    const [dossier, lignes] = await Promise.all([
      this.prisma.dossier.findUnique({
        where: { id: dossierId },
        select: { paysDestination: { select: { id: true, code: true, nom: true } } },
      }),
      this.prisma.document.findMany({
        where: { dossierId },
        select: SELECTION,
        orderBy: [{ version: 'desc' }, { id: 'asc' }],
      }),
    ]);
    const precedents = new Set(lignes.map((l) => l.versionPrecedenteId).filter(Boolean));
    const parId = new Map(lignes.map((l) => [l.id, l]));
    const documents: DocumentVu[] = lignes
      .filter((l) => !precedents.has(l.id))
      .map(({ versionPrecedenteId, ...tete }) => {
        const anciennes: DocumentVu['anciennesVersions'] = [];
        for (let id = versionPrecedenteId; id;) {
          const ancienne = parId.get(id);
          if (!ancienne) break;
          const { versionPrecedenteId: suivant, documentRequis: _, ...reste } = ancienne;
          anciennes.push(reste);
          id = suivant;
        }
        return { ...tete, anciennesVersions: anciennes };
      })
      .sort(
        (a, b) =>
          Number(!!b.documentRequis?.obligatoire) - Number(!!a.documentRequis?.obligatoire) ||
          a.type.localeCompare(b.type),
      );
    return { destination: dossier?.paysDestination ?? null, documents };
  }

  // ---------- Envoi ----------

  /**
   * Envoi d'un fichier : contrôle de la taille et du type réel, dépôt chiffré sous une clé interne,
   * puis nouvelle version SOUMIS. Les versions précédentes sont conservées.
   */
  async envoyer(
    dossierId: string,
    type: TypeDocument,
    contenu: Buffer,
    acteur: UtilisateurConnecte,
  ): Promise<DocumentVu> {
    if (contenu.length === 0) {
      throw new ErreurMetier(HttpStatus.BAD_REQUEST, 'DONNEES_INVALIDES', 'Fichier vide', {
        champs: ['fichier'],
      });
    }
    if (contenu.length > TAILLE_MAX_DOCUMENT_OCTETS) {
      throw new ErreurMetier(
        HttpStatus.PAYLOAD_TOO_LARGE,
        'FICHIER_TROP_GRAND',
        `Le fichier dépasse ${TAILLE_MAX_DOCUMENT_OCTETS / 1024 / 1024} Mo`,
      );
    }
    const typeMime = detecterTypeFichier(contenu);
    if (!typeMime) {
      throw new ErreurMetier(
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
        'TYPE_FICHIER_INVALIDE',
        'Format non accepté : PDF, JPG ou PNG uniquement',
      );
    }

    // Clé interne : ni le nom d'origine du fichier ni l'identité de l'étudiant n'y figurent.
    const cle = `dossiers/${dossierId}/documents/${randomUUID()}.${EXTENSION_PAR_TYPE[typeMime]}`;
    await this.stockage.deposer(cle, contenu, typeMime);

    let resultat: { id: string; notification: NotificationConseiller | null };
    try {
      resultat = await this.prisma.$transaction(async (tx) => {
        const dossier = await this.verrouiller(tx, dossierId);
        if (DOSSIER_FIGE.includes(dossier.statut))
          throw refus('DOSSIER_CLOS', 'Ce dossier est clos');

        const tete =
          type === 'AUTRE'
            ? null
            : await tx.document.findFirst({
                where: { dossierId, type, versionSuivante: null },
                select: { id: true, statut: true, version: true, documentRequisId: true },
              });
        if (tete && !STATUTS_ENVOI_POSSIBLE.includes(tete.statut)) {
          throw refus(
            'TRANSITION_INTERDITE',
            tete.statut === 'SOUMIS'
              ? 'Un document est déjà en cours de validation'
              : 'Ce document est validé : demandez une nouvelle version à votre conseiller',
          );
        }
        const requisId =
          tete?.documentRequisId ??
          (type !== 'AUTRE' && dossier.paysDestinationId
            ? (
                await tx.documentRequis.findUnique({
                  where: { paysId_type: { paysId: dossier.paysDestinationId, type } },
                  select: { id: true },
                })
              )?.id
            : undefined) ??
          null;

        const cree = await tx.document.create({
          data: {
            type,
            statut: 'SOUMIS',
            cheminStockage: cle,
            version: (tete?.version ?? 0) + 1,
            versionPrecedenteId: tete?.id ?? null,
            dateUpload: new Date(),
            dossierId,
            documentRequisId: requisId,
          },
          select: { id: true },
        });

        let notification: NotificationConseiller | null = null;
        if (dossier.conseillerId && acteur.id !== dossier.conseillerId) {
          const conseiller = await tx.utilisateur.findUnique({
            where: { id: dossier.conseillerId },
            select: { email: true, prenom: true },
          });
          if (conseiller) notification = { conseiller, reference: dossier.reference };
        }
        return { id: cree.id, notification };
      });
    } catch (erreur) {
      // Le fichier déposé n'est référencé par rien : on le retire (échec de nettoyage sans conséquence).
      await this.stockage.supprimer(cle).catch(() => undefined);
      throw erreur;
    }

    if (resultat.notification) {
      const { conseiller, reference } = resultat.notification;
      await planifierEmail(
        this.emails,
        this.logger,
        'document-soumis',
        emailNouveauDocument(
          conseiller.email,
          conseiller.prenom,
          reference,
          `${this.config.WEB_URL}/conseiller/dossiers/${dossierId}`,
        ),
      );
    }
    return this.lireVu(dossierId, resultat.id);
  }

  // ---------- Consultation ----------

  /** URL signée de 5 minutes. Chaque consultation est journalisée (qui, quel document, quand, d'où). */
  async lienConsultation(
    dossierId: string,
    documentId: string,
    acteur: UtilisateurConnecte,
    adresseIP?: string,
  ): Promise<{ url: string; expireDansSecondes: number }> {
    const document = await this.trouver(this.prisma, dossierId, documentId);
    if (!document.cheminStockage) {
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Aucun fichier pour ce document');
    }
    const url = await this.stockage.urlSignee(document.cheminStockage, {
      dureeSecondes: DUREE_URL_SIGNEE_SECONDES,
    });
    await this.prisma.journalAudit.create({
      data: {
        action: 'DOCUMENT_CONSULTE',
        entite: 'Document',
        entiteId: documentId,
        acteurId: acteur.id,
        adresseIP,
      },
    });
    return { url, expireDansSecondes: DUREE_URL_SIGNEE_SECONDES };
  }

  // ---------- Décision du conseiller ----------

  /**
   * Valide ou refuse la dernière version d'un document SOUMIS (refus : motif obligatoire).
   * Quand le dernier document requis est validé, le dossier passe à CANDIDATURES_EN_COURS dans la
   * même transaction.
   */
  async decider(
    dossierId: string,
    documentId: string,
    decision: z.output<typeof schemaDecisionDocument>,
    acteur: UtilisateurConnecte,
    adresseIP?: string,
  ): Promise<DocumentVu> {
    const motif = decision.motif?.trim() || null;
    const resultat = await this.prisma.$transaction(async (tx) => {
      const dossier = await this.verrouiller(tx, dossierId);
      if (DOSSIER_FIGE.includes(dossier.statut)) throw refus('DOSSIER_CLOS', 'Ce dossier est clos');
      const document = await this.trouver(tx, dossierId, documentId);
      await this.exigerDerniereVersion(tx, documentId);

      if (!estTransitionDocumentAutorisee(document.statut, decision.statut)) {
        throw refus(
          'TRANSITION_INTERDITE',
          `Transition interdite : ${document.statut} → ${decision.statut}`,
        );
      }
      if (decision.statut === 'REJETE' && !motif) {
        throw refus('MOTIF_REQUIS', 'Un motif est obligatoire pour refuser un document');
      }

      let dateExpiration: Date | null = null;
      if (decision.statut === 'VALIDE') {
        if (decision.dateExpiration) {
          dateExpiration = new Date(`${decision.dateExpiration}T00:00:00.000Z`);
          if (dateExpiration < jourUtc(new Date())) {
            throw new ErreurMetier(
              HttpStatus.UNPROCESSABLE_ENTITY,
              'DONNEES_INVALIDES',
              'La date d’expiration est déjà passée',
              { champs: ['dateExpiration'] },
            );
          }
        } else if (document.documentRequis?.validiteJours && document.dateUpload) {
          dateExpiration = ajouterJours(document.dateUpload, document.documentRequis.validiteJours);
        }
      }

      await tx.document.update({
        where: { id: documentId },
        data: {
          statut: decision.statut,
          motifRejet: decision.statut === 'REJETE' ? motif : null,
          dateExpiration,
        },
      });
      await tx.journalAudit.create({
        data: {
          action: decision.statut === 'VALIDE' ? 'DOCUMENT_VALIDE' : 'DOCUMENT_REJETE',
          entite: 'Document',
          entiteId: documentId,
          acteurId: acteur.id,
          adresseIP,
        },
      });
      const dossierAvance =
        decision.statut === 'VALIDE'
          ? await this.verifierCompletude(tx, dossierId, acteur.id)
          : false;
      return { dossierAvance, reference: dossier.reference };
    });

    await this.prevenirEtudiant(dossierId, resultat.reference, {
      statut: decision.statut,
      motif,
    });
    return this.lireVu(dossierId, documentId);
  }

  /** Le conseiller redemande une nouvelle version d'un document validé : VALIDE → EN_ATTENTE. */
  async redemander(
    dossierId: string,
    documentId: string,
    motif: string | undefined,
    acteur: UtilisateurConnecte,
    adresseIP?: string,
  ): Promise<DocumentVu> {
    const resultat = await this.prisma.$transaction(async (tx) => {
      const dossier = await this.verrouiller(tx, dossierId);
      if (DOSSIER_FIGE.includes(dossier.statut)) throw refus('DOSSIER_CLOS', 'Ce dossier est clos');
      const document = await this.trouver(tx, dossierId, documentId);
      await this.exigerDerniereVersion(tx, documentId);
      if (!estTransitionDocumentAutorisee(document.statut, 'EN_ATTENTE')) {
        throw refus(
          'TRANSITION_INTERDITE',
          `Transition interdite : ${document.statut} → EN_ATTENTE`,
        );
      }
      const nouvelle = await tx.document.create({
        data: {
          type: document.type,
          statut: 'EN_ATTENTE',
          version: document.version + 1,
          versionPrecedenteId: document.id,
          motifRejet: motif?.trim() || null,
          dossierId,
          documentRequisId: document.documentRequisId,
        },
        select: { id: true },
      });
      await tx.journalAudit.create({
        data: {
          action: 'DOCUMENT_NOUVELLE_VERSION_DEMANDEE',
          entite: 'Document',
          entiteId: document.id,
          acteurId: acteur.id,
          adresseIP,
        },
      });
      return { id: nouvelle.id, reference: dossier.reference };
    });
    await this.prevenirEtudiant(dossierId, resultat.reference, {
      statut: 'EN_ATTENTE',
      motif: motif?.trim() || null,
    });
    return this.lireVu(dossierId, resultat.id);
  }

  /**
   * Quand tous les documents obligatoires du pays de destination sont validés, passe le dossier de
   * DOCUMENTS_EN_COLLECTE à CANDIDATURES_EN_COURS. À appeler dans la transaction qui valide un
   * document, ou qui fait entrer le dossier dans DOCUMENTS_EN_COLLECTE (acompte reçu).
   */
  async verifierCompletude(
    tx: Prisma.TransactionClient,
    dossierId: string,
    auteurId: string,
  ): Promise<boolean> {
    const dossier = await tx.dossier.findUnique({
      where: { id: dossierId },
      select: { statut: true, paysDestinationId: true },
    });
    if (dossier?.statut !== 'DOCUMENTS_EN_COLLECTE' || !dossier.paysDestinationId) return false;

    const requis = await tx.documentRequis.findMany({
      where: { paysId: dossier.paysDestinationId, obligatoire: true },
      select: { id: true },
    });
    if (requis.length === 0) return false;
    const valides = await tx.document.findMany({
      where: {
        dossierId,
        statut: 'VALIDE',
        versionSuivante: null,
        documentRequisId: { in: requis.map((r) => r.id) },
      },
      select: { documentRequisId: true },
    });
    const ids = new Set(valides.map((d) => d.documentRequisId));
    if (!requis.every((r) => ids.has(r.id))) return false;

    await this.dossiers.changerStatut(
      {
        dossierId,
        vers: 'CANDIDATURES_EN_COURS',
        auteurId,
        motif: 'Tous les documents requis sont validés',
      },
      tx,
    );
    return true;
  }

  // ---------- Internes ----------

  /** Verrouille la ligne du dossier : les envois et décisions d'un même dossier s'exécutent à la file. */
  private async verrouiller(tx: Prisma.TransactionClient, dossierId: string) {
    const [dossier] = await tx.$queryRaw<
      {
        statut: StatutDossier;
        conseillerId: string | null;
        paysDestinationId: string | null;
        reference: string;
      }[]
    >`SELECT "statut", "conseillerId", "paysDestinationId", "reference" FROM "Dossier"
      WHERE "id" = ${dossierId}::uuid FOR UPDATE`;
    if (!dossier)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Dossier introuvable');
    return dossier;
  }

  /** Un document du dossier, sinon 404 : un identifiant d'un autre dossier ne révèle rien. */
  private async trouver(
    client: Pick<PrismaService, 'document'> | Prisma.TransactionClient,
    dossierId: string,
    documentId: string,
  ) {
    const trouve = /^[0-9a-f-]{36}$/i.test(documentId)
      ? await client.document.findFirst({
          where: { id: documentId, dossierId },
          select: {
            id: true,
            type: true,
            statut: true,
            version: true,
            cheminStockage: true,
            dateUpload: true,
            documentRequisId: true,
            documentRequis: { select: { validiteJours: true } },
          },
        })
      : null;
    if (!trouve)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Document introuvable');
    return trouve;
  }

  private async exigerDerniereVersion(tx: Prisma.TransactionClient, documentId: string) {
    const suivante = await tx.document.findFirst({
      where: { versionPrecedenteId: documentId },
      select: { id: true },
    });
    if (suivante) {
      throw refus('TRANSITION_INTERDITE', 'Une version plus récente de ce document existe');
    }
  }

  private async lireVu(dossierId: string, documentId: string): Promise<DocumentVu> {
    const { documents } = await this.lister(dossierId);
    const vu = documents.find(
      (d) => d.id === documentId || d.anciennesVersions.some((a) => a.id === documentId),
    );
    if (!vu) throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Document introuvable');
    return vu;
  }

  private async prevenirEtudiant(
    dossierId: string,
    reference: string,
    decision: { statut: 'VALIDE' | 'REJETE' | 'EN_ATTENTE'; motif: string | null },
  ) {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id: dossierId },
      select: { etudiant: { select: { utilisateur: { select: { email: true, prenom: true } } } } },
    });
    const etudiant = dossier?.etudiant.utilisateur;
    if (!etudiant) return;
    await planifierEmail(
      this.emails,
      this.logger,
      'document-decision',
      emailDecisionDocument(
        etudiant.email,
        etudiant.prenom,
        reference,
        decision,
        `${this.config.WEB_URL}/etudiant/documents`,
      ),
    );
  }
}
