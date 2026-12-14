import type { StatutDossier } from '@campusinfo/shared';
import { LIBELLE_STATUT_DOSSIER } from '@/lib/libelles';

/** Étapes du parcours normal, dans l'ordre (les statuts hors parcours : suspendu, refusé, annulé…). */
export const ETAPES: StatutDossier[] = [
  'PROSPECT',
  'BILAN_EN_COURS',
  'RECOMMANDATIONS_PROPOSEES',
  'ATTENTE_ACOMPTE',
  'DOCUMENTS_EN_COLLECTE',
  'CANDIDATURES_EN_COURS',
  'ATTENTE_REPONSES',
  'CHOIX_OFFRE',
  'VISA_EN_COURS',
  'PREPARATION_DEPART',
  'PARTI',
];

/** Ce que l'étudiant doit faire maintenant, selon le statut. */
export const PROCHAINE_ACTION: Partial<
  Record<StatutDossier, { texte: string; href: string; libelle: string }>
> = {
  PROSPECT: {
    texte: 'Commencez par remplir votre bilan d’orientation.',
    href: '/etudiant/bilan',
    libelle: 'Remplir mon bilan',
  },
  BILAN_EN_COURS: {
    texte: 'Terminez votre bilan puis soumettez-le à votre conseiller.',
    href: '/etudiant/bilan',
    libelle: 'Continuer mon bilan',
  },
  RECOMMANDATIONS_PROPOSEES: {
    texte: 'Votre conseiller vous propose des programmes : acceptez ou refusez-les.',
    href: '/etudiant/bilan',
    libelle: 'Voir les recommandations',
  },
  ATTENTE_ACOMPTE: {
    texte: 'Réglez l’acompte à l’agence ou par virement : votre dossier avancera dès sa réception.',
    href: '/etudiant/factures',
    libelle: 'Voir ma facture',
  },
  DOCUMENTS_EN_COLLECTE: {
    texte: 'Envoyez les documents demandés pour votre pays de destination.',
    href: '/etudiant/documents',
    libelle: 'Envoyer mes documents',
  },
  CANDIDATURES_EN_COURS: {
    texte: 'Votre conseiller prépare vos candidatures.',
    href: '/etudiant/candidatures',
    libelle: 'Voir mes candidatures',
  },
  ATTENTE_REPONSES: {
    texte: 'Les universités étudient vos candidatures.',
    href: '/etudiant/candidatures',
    libelle: 'Voir mes candidatures',
  },
  CHOIX_OFFRE: {
    texte: 'Vous avez des réponses : votre offre doit être choisie.',
    href: '/etudiant/candidatures',
    libelle: 'Voir mes candidatures',
  },
  VISA_EN_COURS: {
    texte: 'Suivez les étapes de votre demande de visa.',
    href: '/etudiant/visa',
    libelle: 'Suivre mon visa',
  },
  PREPARATION_DEPART: {
    texte: 'Préparez votre départ : logement et accueil à l’aéroport.',
    href: '/etudiant/logement',
    libelle: 'Préparer mon départ',
  },
};

/** Frise du parcours : l'étape courante est annoncée aux lecteurs d'écran (aria-current). */
export function Parcours({ statut }: { statut: StatutDossier }) {
  const index = ETAPES.indexOf(statut);
  return (
    <ol className="parcours" aria-label="Étapes de votre dossier">
      {ETAPES.map((etape, i) => (
        <li
          key={etape}
          aria-current={etape === statut ? 'step' : undefined}
          className={index >= 0 && i < index ? 'fait' : undefined}
        >
          {index >= 0 && i < index && <span className="sr-only">Terminé : </span>}
          {LIBELLE_STATUT_DOSSIER[etape]}
        </li>
      ))}
    </ol>
  );
}
