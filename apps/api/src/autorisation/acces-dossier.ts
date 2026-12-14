import type { UtilisateurConnecte } from './types.ts';

/**
 * Règle d'accès à un dossier (CLAUDE.md) : l'administrateur, le conseiller assigné,
 * ou l'étudiant propriétaire. Un conseiller ne voit pas un dossier non assigné.
 */
export const peutAccederAuDossier = (
  utilisateur: UtilisateurConnecte,
  dossier: { etudiantId: string; conseillerId: string | null },
): boolean => {
  switch (utilisateur.role) {
    case 'ADMINISTRATEUR':
      return true;
    case 'CONSEILLER':
      return dossier.conseillerId === utilisateur.id;
    case 'ETUDIANT':
      return dossier.etudiantId === utilisateur.id;
  }
};
