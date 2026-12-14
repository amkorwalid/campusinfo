// Graphe des transitions de StatutDossier, recopié du diagramme d'états du dossier (docs/uml).
// Toute transition passe par DossierService.changerStatut() (phase 2), qui s'appuie sur ce graphe.
import { StatutDossier } from './enums.ts';

/**
 * États actifs : de PROSPECT à PREPARATION_DEPART dans l'ordre de l'énumération (VISA_REFUSE inclus,
 * puisqu'un recours reste possible). Depuis chacun : SUSPENDU (impayé) et ANNULE (motif obligatoire).
 */
export const ETATS_ACTIFS: readonly StatutDossier[] = [
  StatutDossier.PROSPECT,
  StatutDossier.BILAN_EN_COURS,
  StatutDossier.RECOMMANDATIONS_PROPOSEES,
  StatutDossier.ATTENTE_ACOMPTE,
  StatutDossier.DOCUMENTS_EN_COLLECTE,
  StatutDossier.CANDIDATURES_EN_COURS,
  StatutDossier.ATTENTE_REPONSES,
  StatutDossier.CHOIX_OFFRE,
  StatutDossier.VISA_EN_COURS,
  StatutDossier.VISA_REFUSE,
  StatutDossier.PREPARATION_DEPART,
];

/** Transitions explicites du diagramme (hors SUSPENDU / ANNULE depuis un état actif). */
const TRANSITIONS: Readonly<Record<StatutDossier, readonly StatutDossier[]>> = {
  PROSPECT: [StatutDossier.BILAN_EN_COURS],
  BILAN_EN_COURS: [StatutDossier.RECOMMANDATIONS_PROPOSEES],
  RECOMMANDATIONS_PROPOSEES: [StatutDossier.BILAN_EN_COURS, StatutDossier.ATTENTE_ACOMPTE],
  ATTENTE_ACOMPTE: [StatutDossier.DOCUMENTS_EN_COLLECTE],
  DOCUMENTS_EN_COLLECTE: [StatutDossier.CANDIDATURES_EN_COURS],
  CANDIDATURES_EN_COURS: [StatutDossier.ATTENTE_REPONSES],
  ATTENTE_REPONSES: [StatutDossier.CHOIX_OFFRE, StatutDossier.REFUSE],
  CHOIX_OFFRE: [StatutDossier.VISA_EN_COURS],
  VISA_EN_COURS: [StatutDossier.PREPARATION_DEPART, StatutDossier.VISA_REFUSE],
  VISA_REFUSE: [StatutDossier.VISA_EN_COURS, StatutDossier.ARCHIVE],
  PREPARATION_DEPART: [StatutDossier.PARTI],
  PARTI: [StatutDossier.ARCHIVE],
  REFUSE: [StatutDossier.ARCHIVE],
  // Retour à l'état d'origine une fois régularisé : le service vérifie que la cible est bien
  // l'état d'avant la suspension (lu dans HistoriqueStatut).
  SUSPENDU: [...ETATS_ACTIFS, StatutDossier.ANNULE],
  ANNULE: [StatutDossier.ARCHIVE],
  ARCHIVE: [],
};

export const estEtatActif = (statut: StatutDossier): boolean => ETATS_ACTIFS.includes(statut);

/** Cibles autorisées depuis un statut, sans tenir compte du contexte (origine d'une suspension). */
export const ciblesAutorisees = (depuis: StatutDossier): readonly StatutDossier[] =>
  estEtatActif(depuis)
    ? [...TRANSITIONS[depuis], StatutDossier.SUSPENDU, StatutDossier.ANNULE]
    : TRANSITIONS[depuis];

export const estTransitionAutorisee = (depuis: StatutDossier, vers: StatutDossier): boolean =>
  ciblesAutorisees(depuis).includes(vers);

/** Statuts dont l'entrée exige un motif écrit (diagramme d'états : suspension et annulation). */
export const statutsAvecMotifObligatoire: readonly StatutDossier[] = [
  StatutDossier.SUSPENDU,
  StatutDossier.ANNULE,
];
