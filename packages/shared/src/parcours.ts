// Règles du parcours après la collecte des documents : candidatures, visa, logement et accueil.
// Chaque statut a son petit graphe de transitions ; l'api les applique avant toute écriture (422 sinon).
import { StatutCandidature, StatutDemande, StatutRendezVous, StatutVisa } from './enums.ts';

const graphe = <S extends string>(table: Readonly<Record<S, readonly S[]>>) => ({
  cibles: (depuis: S): readonly S[] => table[depuis],
  autorisee: (depuis: S, vers: S): boolean => table[depuis].includes(vers),
});

const candidature = graphe<StatutCandidature>({
  EN_PREPARATION: [StatutCandidature.SOUMISE, StatutCandidature.RETIREE],
  SOUMISE: [
    StatutCandidature.ACCEPTEE,
    StatutCandidature.LISTE_ATTENTE,
    StatutCandidature.REFUSEE,
    StatutCandidature.RETIREE,
  ],
  LISTE_ATTENTE: [StatutCandidature.ACCEPTEE, StatutCandidature.REFUSEE, StatutCandidature.RETIREE],
  ACCEPTEE: [StatutCandidature.RETIREE],
  REFUSEE: [],
  RETIREE: [],
});
export const ciblesCandidature = candidature.cibles;
export const estTransitionCandidatureAutorisee = candidature.autorisee;

/** Statuts qui correspondent à une réponse de l'université (le conseiller peut y joindre sa lettre). */
export const REPONSES_UNIVERSITE: readonly StatutCandidature[] = [
  StatutCandidature.ACCEPTEE,
  StatutCandidature.LISTE_ATTENTE,
  StatutCandidature.REFUSEE,
];

const visa = graphe<StatutVisa>({
  EN_PREPARATION: [StatutVisa.DEPOSE],
  DEPOSE: [StatutVisa.ACCORDE, StatutVisa.REFUSE],
  ACCORDE: [],
  // Refus : recours sur la même demande, ou nouvelle tentative (nouvelle ligne Visa).
  REFUSE: [StatutVisa.RECOURS],
  RECOURS: [StatutVisa.ACCORDE, StatutVisa.REFUSE],
});
export const ciblesVisa = visa.cibles;
export const estTransitionVisaAutorisee = visa.autorisee;

/** Étapes de la checklist visa, créées avec chaque tentative. Le conseiller peut en ajouter ou en retirer. */
export const ETAPES_VISA_PAR_DEFAUT: readonly string[] = [
  'Dossier de visa constitué',
  'Rendez-vous au consulat ou au centre de dépôt',
  'Dépôt du dossier et prise des empreintes',
  'Décision reçue',
];

const demande = graphe<StatutDemande>({
  DEMANDEE: [StatutDemande.EN_COURS, StatutDemande.CONFIRMEE, StatutDemande.ANNULEE],
  EN_COURS: [StatutDemande.CONFIRMEE, StatutDemande.ANNULEE],
  CONFIRMEE: [StatutDemande.ANNULEE],
  ANNULEE: [],
});
export const ciblesDemande = demande.cibles;
export const estTransitionDemandeAutorisee = demande.autorisee;

const rendezVous = graphe<StatutRendezVous>({
  DEMANDE: [StatutRendezVous.CONFIRME, StatutRendezVous.ANNULE],
  CONFIRME: [StatutRendezVous.HONORE, StatutRendezVous.ABSENT, StatutRendezVous.ANNULE],
  HONORE: [],
  ANNULE: [],
  ABSENT: [],
});
export const estTransitionRendezVousAutorisee = rendezVous.autorisee;
