// Énumérations du domaine, partagées par web, api et worker.
// Source de vérité : docs/uml/UML_Campus_Info_v2.1.md (diagramme de classes et diagrammes d'états).
// Elles doivent rester identiques aux énumérations de packages/db/prisma/schema.prisma :
// un test dans packages/db le vérifie.

const enumeration = <const T extends readonly string[]>(...valeurs: T) =>
  Object.freeze(Object.fromEntries(valeurs.map((v) => [v, v]))) as { readonly [K in T[number]]: K };

/** Statut du dossier : machine à états, voir le diagramme d'états du dossier. */
export const StatutDossier = enumeration(
  'PROSPECT',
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
  'PARTI',
  'REFUSE',
  'SUSPENDU',
  'ANNULE',
  'ARCHIVE',
);
export type StatutDossier = (typeof StatutDossier)[keyof typeof StatutDossier];

export const StatutDocument = enumeration('EN_ATTENTE', 'SOUMIS', 'VALIDE', 'REJETE', 'EXPIRE');
export type StatutDocument = (typeof StatutDocument)[keyof typeof StatutDocument];

export const StatutFacture = enumeration('EMISE', 'PARTIELLEMENT_PAYEE', 'PAYEE', 'ANNULEE');
export type StatutFacture = (typeof StatutFacture)[keyof typeof StatutFacture];

/** Pas de paiement en ligne : l'administrateur enregistre les paiements reçus. */
export const ModePaiement = enumeration('ESPECES', 'VIREMENT');
export type ModePaiement = (typeof ModePaiement)[keyof typeof ModePaiement];

export const TypeFacture = enumeration('ACOMPTE', 'SOLDE', 'AUTRE');
export type TypeFacture = (typeof TypeFacture)[keyof typeof TypeFacture];

/** Jetons envoyés par email (activation, mot de passe oublié, invitation de l'équipe). */
export const TypeJeton = enumeration('ACTIVATION', 'REINITIALISATION', 'INVITATION');
export type TypeJeton = (typeof TypeJeton)[keyof typeof TypeJeton];

/** L'administrateur a aussi les droits du conseiller. */
export const Role = enumeration('ETUDIANT', 'CONSEILLER', 'ADMINISTRATEUR');
export type Role = (typeof Role)[keyof typeof Role];

export const StatutCompte = enumeration('INACTIF', 'ACTIF', 'DESACTIVE');
export type StatutCompte = (typeof StatutCompte)[keyof typeof StatutCompte];

export const TypeDocument = enumeration(
  'PASSEPORT',
  'CIN',
  'ACTE_NAISSANCE',
  'PHOTO_IDENTITE',
  'BACCALAUREAT',
  'RELEVE_NOTES',
  'DIPLOME',
  'CERTIFICAT_LANGUE',
  'LETTRE_MOTIVATION',
  'CV',
  'RELEVE_BANCAIRE',
  'ATTESTATION_PRISE_EN_CHARGE',
  'LETTRE_ADMISSION',
  'AUTRE',
);
export type TypeDocument = (typeof TypeDocument)[keyof typeof TypeDocument];

export const StatutCandidature = enumeration(
  'EN_PREPARATION',
  'SOUMISE',
  'ACCEPTEE',
  'LISTE_ATTENTE',
  'REFUSEE',
  'RETIREE',
);
export type StatutCandidature = (typeof StatutCandidature)[keyof typeof StatutCandidature];

export const StatutVisa = enumeration('EN_PREPARATION', 'DEPOSE', 'ACCORDE', 'REFUSE', 'RECOURS');
export type StatutVisa = (typeof StatutVisa)[keyof typeof StatutVisa];

/** Statut d'une demande de logement ou d'accueil aéroport. */
export const StatutDemande = enumeration('DEMANDEE', 'EN_COURS', 'CONFIRMEE', 'ANNULEE');
export type StatutDemande = (typeof StatutDemande)[keyof typeof StatutDemande];

export const StatutRendezVous = enumeration('DEMANDE', 'CONFIRME', 'HONORE', 'ANNULE', 'ABSENT');
export type StatutRendezVous = (typeof StatutRendezVous)[keyof typeof StatutRendezVous];

export const CanalRendezVous = enumeration('AGENCE', 'TELEPHONE', 'VISIO');
export type CanalRendezVous = (typeof CanalRendezVous)[keyof typeof CanalRendezVous];

export const TypeNotification = enumeration(
  'STATUT_DOSSIER',
  'DOCUMENT',
  'CANDIDATURE',
  'VISA',
  'MESSAGE',
  'FACTURE',
  'PAIEMENT',
  'RENDEZ_VOUS',
  'RAPPEL',
);
export type TypeNotification = (typeof TypeNotification)[keyof typeof TypeNotification];

export const CanalNotification = enumeration('APPLICATION', 'EMAIL', 'WHATSAPP');
export type CanalNotification = (typeof CanalNotification)[keyof typeof CanalNotification];
