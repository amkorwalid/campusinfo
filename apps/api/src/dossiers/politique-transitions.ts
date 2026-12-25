import type { Role, StatutDossier } from '@campusinfo/shared';

/**
 * Qui peut déclencher une transition à la main, par l'API. Les transitions automatiques (documents
 * validés, acompte reçu, réponses des universités…) passent par `changerStatut()` depuis leur service
 * et ne sont pas concernées.
 *  - conseiller assigné et administrateur : toute transition permise par le graphe ;
 *  - étudiant propriétaire : abandonner son dossier (ANNULE) et refuser les recommandations proposées.
 */
export const peutDeclencherTransition = (
  role: Role,
  depuis: StatutDossier,
  vers: StatutDossier,
): boolean => {
  if (role !== 'ETUDIANT') return true;
  return vers === 'ANNULE' || (depuis === 'RECOMMANDATIONS_PROPOSEES' && vers === 'BILAN_EN_COURS');
};
