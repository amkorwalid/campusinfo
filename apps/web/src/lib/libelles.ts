// Libellés français des énumérations de l'API. Un test vérifie qu'aucune valeur n'est oubliée.
import {
  CanalRendezVous,
  ModePaiement,
  StatutCandidature,
  StatutDemande,
  StatutDocument,
  StatutDossier,
  StatutFacture,
  StatutRendezVous,
  StatutVisa,
  TypeDocument,
  TypeFacture,
} from '@campusinfo/shared';

type Libelles<E extends Record<string, string>> = Record<E[keyof E], string>;

export const LIBELLE_STATUT_DOSSIER: Libelles<typeof StatutDossier> = {
  PROSPECT: 'Prospect',
  BILAN_EN_COURS: 'Bilan en cours',
  RECOMMANDATIONS_PROPOSEES: 'Recommandations proposées',
  ATTENTE_ACOMPTE: 'En attente de l’acompte',
  DOCUMENTS_EN_COLLECTE: 'Collecte des documents',
  CANDIDATURES_EN_COURS: 'Candidatures en cours',
  ATTENTE_REPONSES: 'En attente des réponses',
  CHOIX_OFFRE: 'Choix de l’offre',
  VISA_EN_COURS: 'Visa en cours',
  VISA_REFUSE: 'Visa refusé',
  PREPARATION_DEPART: 'Préparation du départ',
  PARTI: 'Parti',
  REFUSE: 'Refusé',
  SUSPENDU: 'Suspendu',
  ANNULE: 'Annulé',
  ARCHIVE: 'Archivé',
};

export const LIBELLE_STATUT_DOCUMENT: Libelles<typeof StatutDocument> = {
  EN_ATTENTE: 'À fournir',
  SOUMIS: 'À valider',
  VALIDE: 'Validé',
  REJETE: 'Refusé',
  EXPIRE: 'Expiré',
};

export const LIBELLE_TYPE_DOCUMENT: Libelles<typeof TypeDocument> = {
  PASSEPORT: 'Passeport',
  CIN: 'Carte nationale d’identité',
  ACTE_NAISSANCE: 'Acte de naissance',
  PHOTO_IDENTITE: 'Photo d’identité',
  BACCALAUREAT: 'Baccalauréat',
  RELEVE_NOTES: 'Relevé de notes',
  DIPLOME: 'Diplôme',
  CERTIFICAT_LANGUE: 'Certificat de langue',
  LETTRE_MOTIVATION: 'Lettre de motivation',
  CV: 'CV',
  RELEVE_BANCAIRE: 'Relevé bancaire',
  ATTESTATION_PRISE_EN_CHARGE: 'Attestation de prise en charge',
  LETTRE_ADMISSION: 'Lettre d’admission',
  AUTRE: 'Autre document',
};

export const LIBELLE_STATUT_CANDIDATURE: Libelles<typeof StatutCandidature> = {
  EN_PREPARATION: 'En préparation',
  SOUMISE: 'Soumise',
  ACCEPTEE: 'Acceptée',
  LISTE_ATTENTE: 'Liste d’attente',
  REFUSEE: 'Refusée',
  RETIREE: 'Retirée',
};

export const LIBELLE_STATUT_VISA: Libelles<typeof StatutVisa> = {
  EN_PREPARATION: 'En préparation',
  DEPOSE: 'Déposé',
  ACCORDE: 'Accordé',
  REFUSE: 'Refusé',
  RECOURS: 'Recours',
};

export const LIBELLE_STATUT_DEMANDE: Libelles<typeof StatutDemande> = {
  DEMANDEE: 'Demandé',
  EN_COURS: 'En cours',
  CONFIRMEE: 'Confirmé',
  ANNULEE: 'Annulé',
};

export const LIBELLE_STATUT_FACTURE: Libelles<typeof StatutFacture> = {
  EMISE: 'À payer',
  PARTIELLEMENT_PAYEE: 'Partiellement payée',
  PAYEE: 'Payée',
  ANNULEE: 'Annulée',
};

export const LIBELLE_TYPE_FACTURE: Libelles<typeof TypeFacture> = {
  ACOMPTE: 'Acompte',
  SOLDE: 'Solde',
  AUTRE: 'Autre',
};

export const LIBELLE_MODE_PAIEMENT: Libelles<typeof ModePaiement> = {
  ESPECES: 'Espèces',
  VIREMENT: 'Virement',
};

export const LIBELLE_STATUT_RENDEZ_VOUS: Libelles<typeof StatutRendezVous> = {
  DEMANDE: 'Demandé',
  CONFIRME: 'Confirmé',
  HONORE: 'Honoré',
  ANNULE: 'Annulé',
  ABSENT: 'Absent',
};

export const LIBELLE_CANAL: Libelles<typeof CanalRendezVous> = {
  AGENCE: 'À l’agence',
  TELEPHONE: 'Par téléphone',
  VISIO: 'En visioconférence',
};

/** Ton du badge selon le statut (couleur + texte : jamais la couleur seule). */
export type Ton = 'neutre' | 'info' | 'succes' | 'attention' | 'erreur';

export const tonDossier = (statut: StatutDossier): Ton =>
  (
    ({
      PARTI: 'succes',
      PREPARATION_DEPART: 'succes',
      VISA_REFUSE: 'erreur',
      REFUSE: 'erreur',
      ANNULE: 'erreur',
      SUSPENDU: 'attention',
      ATTENTE_ACOMPTE: 'attention',
      ARCHIVE: 'neutre',
    }) as Partial<Record<StatutDossier, Ton>>
  )[statut] ?? 'info';

export const tonDocument = (statut: StatutDocument): Ton =>
  (<Record<StatutDocument, Ton>>{
    VALIDE: 'succes',
    SOUMIS: 'info',
    EN_ATTENTE: 'neutre',
    REJETE: 'erreur',
    EXPIRE: 'attention',
  })[statut];

export const tonFacture = (statut: StatutFacture): Ton =>
  (<Record<StatutFacture, Ton>>{
    PAYEE: 'succes',
    EMISE: 'attention',
    PARTIELLEMENT_PAYEE: 'info',
    ANNULEE: 'neutre',
  })[statut];

// ---------- Formats ----------

const dateFr = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dateHeureFr = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export const formaterDate = (iso: string | null | undefined): string =>
  iso ? dateFr.format(new Date(iso)) : '—';
export const formaterDateHeure = (iso: string | null | undefined): string =>
  iso ? dateHeureFr.format(new Date(iso)) : '—';
export const formaterMontant = (montant: string | number, devise = 'MAD'): string =>
  `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(montant))} ${devise}`;
