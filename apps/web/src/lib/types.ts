// Formes des réponses de l'API utilisées par les écrans (dates en texte ISO, montants en texte décimal).
import type {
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

export interface Personne {
  id: string;
  prenom: string;
  nom: string;
}

export interface Programme {
  id: string;
  intitule: string;
  niveau: string;
  universite: { id?: string; nom: string; ville: string; pays: { code: string; nom: string } };
}

export interface Dossier {
  id: string;
  reference: string;
  statut: StatutDossier;
  anneeAcademique: string | null;
  dateOuverture: string;
  dateCloture: string | null;
  etudiant: Personne;
  conseiller: Personne | null;
  transitionsPossibles: StatutDossier[];
}

export interface Candidature {
  id: string;
  statut: StatutCandidature;
  offreChoisie: boolean;
  dateSoumission: string | null;
  dateReponse: string | null;
  programmeId: string;
  documentReponseId: string | null;
  programme: Programme;
}

export interface DossierEtudiant extends Dossier {
  candidatures: Candidature[];
}

export interface Document {
  id: string;
  type: TypeDocument;
  statut: StatutDocument;
  version: number;
  motifRejet: string | null;
  dateExpiration: string | null;
  dateUpload: string | null;
  documentRequis: {
    obligatoire: boolean;
    validiteJours: number | null;
    etape: string | null;
  } | null;
  anciennesVersions: {
    id: string;
    version: number;
    statut: StatutDocument;
    dateUpload: string | null;
  }[];
}

export interface ListeDocuments {
  destination: { id: string; code: string; nom: string } | null;
  documents: Document[];
}

export interface Bilan {
  id: string;
  reponses: Record<string, unknown>;
  dateSoumission: string | null;
  accepteParEtudiant: boolean | null;
  programmesRecommandes: Programme[];
}

export interface Visa {
  id: string;
  statut: StatutVisa;
  tentative: number;
  dateDepot: string | null;
  dateDecision: string | null;
  motifRefus: string | null;
  candidatureId: string;
  etapes: { id: string; libelle: string; faite: boolean; echeance: string | null }[];
}

export interface Logement {
  id: string;
  ville: string;
  budgetMax: string | null;
  statut: StatutDemande;
  optionChoisie: string | null;
}

export interface AccueilAeroport {
  id: string;
  numeroVol: string | null;
  dateArrivee: string | null;
  statut: StatutDemande;
}

export interface Paiement {
  id: string;
  montant: string;
  mode: ModePaiement;
  referenceVirement: string | null;
  dateReception: string;
  recuDisponible: boolean;
}

export interface Facture {
  id: string;
  numero: string;
  type: TypeFacture;
  montantTotal: string;
  devise: string;
  statut: StatutFacture;
  dateEmission: string;
  dateEcheance: string | null;
  dossierId: string;
  lignes: {
    id: string;
    quantite: number;
    prixUnitaire: string;
    prestation: { id: string; libelle: string };
  }[];
  paiements: Paiement[];
  totalPaye: string;
  resteDu: string;
}

export interface Prestation {
  id: string;
  libelle: string;
  prix: string;
  acompte: boolean;
}

export interface RendezVous {
  id: string;
  dateHeure: string;
  statut: StatutRendezVous;
  canal: CanalRendezVous;
  nomProspect: string | null;
  telephoneProspect: string | null;
  etudiantId: string | null;
  conseillerId: string;
  etudiant: { utilisateur: { prenom: string; nom: string } } | null;
}

export interface Message {
  id: string;
  contenu: string;
  dateEnvoi: string;
  lu: boolean;
  auteur: { id: string; prenom: string; nom: string; role: string };
}

export interface Tache {
  id: string;
  titre: string;
  echeance: string | null;
  terminee: boolean;
  dossierId: string;
  conseillerId: string;
  dossier: { reference: string };
}

export interface Notification {
  id: string;
  type: string;
  message: string;
  lue: boolean;
  dateCreation: string;
}

export interface Historique {
  id: string;
  ancien: StatutDossier | null;
  nouveau: StatutDossier;
  motif: string | null;
  date: string;
  auteur: { prenom: string; nom: string; role: string };
}
