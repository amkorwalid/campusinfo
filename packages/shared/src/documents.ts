// Règles des documents partagées par l'api et le web : formats acceptés, taille, durée des liens
// et machine à états d'un document (diagramme d'états « statut d'un document », docs/uml).
import { StatutDocument, TypeDocument } from './enums.ts';

/** Taille maximale d'un fichier envoyé : 10 Mo. */
export const TAILLE_MAX_DOCUMENT_OCTETS = 10 * 1024 * 1024;

/** Formats acceptés (vérifiés sur le contenu réel du fichier par l'api, pas sur son nom). */
export const TYPES_MIME_DOCUMENT = ['application/pdf', 'image/jpeg', 'image/png'] as const;
export type TypeMimeDocument = (typeof TYPES_MIME_DOCUMENT)[number];

/** Durée de validité d'une URL signée de consultation : 5 minutes (CLAUDE.md). */
export const DUREE_URL_SIGNEE_SECONDES = 300;

const TRANSITIONS_DOCUMENT: Readonly<Record<StatutDocument, readonly StatutDocument[]>> = {
  EN_ATTENTE: [StatutDocument.SOUMIS],
  SOUMIS: [StatutDocument.VALIDE, StatutDocument.REJETE],
  REJETE: [StatutDocument.SOUMIS],
  VALIDE: [StatutDocument.EXPIRE, StatutDocument.EN_ATTENTE],
  EXPIRE: [StatutDocument.SOUMIS],
};

/**
 * Transitions d'un document (d'une ligne de la checklist). Chaque envoi crée une nouvelle version,
 * donc « REJETE → SOUMIS » est l'envoi d'une version n+1 : l'ancienne version reste REJETE.
 */
export const estTransitionDocumentAutorisee = (
  depuis: StatutDocument,
  vers: StatutDocument,
): boolean => TRANSITIONS_DOCUMENT[depuis].includes(vers);

/** Statuts depuis lesquels l'étudiant peut envoyer un fichier (nouvelle version). */
export const STATUTS_ENVOI_POSSIBLE: readonly StatutDocument[] = [
  StatutDocument.EN_ATTENTE,
  StatutDocument.REJETE,
  StatutDocument.EXPIRE,
];

/**
 * Types qui n'ont pas une seule ligne par dossier : chaque envoi ouvre sa propre série de versions
 * (plusieurs lettres d'admission, pièces diverses). Les autres types ont une série par dossier.
 */
export const TYPES_DOCUMENT_MULTIPLES: readonly TypeDocument[] = [
  TypeDocument.AUTRE,
  TypeDocument.LETTRE_ADMISSION,
];
