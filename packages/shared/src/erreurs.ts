// Codes d'erreur renvoyés par l'API dans le champ `code`, pour que le web affiche le bon message.

export const CodeErreur = {
  DONNEES_INVALIDES: 'DONNEES_INVALIDES',
  NON_AUTHENTIFIE: 'NON_AUTHENTIFIE',
  ACCES_REFUSE: 'ACCES_REFUSE',
  INTROUVABLE: 'INTROUVABLE',
  EMAIL_DEJA_UTILISE: 'EMAIL_DEJA_UTILISE',
  JETON_INVALIDE: 'JETON_INVALIDE',
  IDENTIFIANTS_INVALIDES: 'IDENTIFIANTS_INVALIDES',
  COMPTE_INACTIF: 'COMPTE_INACTIF',
  COMPTE_DESACTIVE: 'COMPTE_DESACTIVE',
  TROP_DE_TENTATIVES: 'TROP_DE_TENTATIVES',
  TRANSITION_INTERDITE: 'TRANSITION_INTERDITE',
  MOTIF_REQUIS: 'MOTIF_REQUIS',
  CONSEILLER_REQUIS: 'CONSEILLER_REQUIS',
  CONSEILLER_INVALIDE: 'CONSEILLER_INVALIDE',
  DOSSIER_ACTIF_EXISTANT: 'DOSSIER_ACTIF_EXISTANT',
  CONFLIT: 'CONFLIT',
  FICHIER_TROP_GRAND: 'FICHIER_TROP_GRAND',
  TYPE_FICHIER_INVALIDE: 'TYPE_FICHIER_INVALIDE',
  DOSSIER_CLOS: 'DOSSIER_CLOS',
} as const;
export type CodeErreur = (typeof CodeErreur)[keyof typeof CodeErreur];

/** Corps d'une réponse d'erreur de l'API. `champs` : noms des champs invalides, jamais leurs valeurs. */
export interface ErreurApi {
  statusCode: number;
  code: CodeErreur;
  message: string;
  champs?: string[];
  reessayerDansSecondes?: number;
}
