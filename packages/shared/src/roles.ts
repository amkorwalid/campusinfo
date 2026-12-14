// Hiérarchie des rôles : l'administrateur a aussi les droits du conseiller (il hérite de Conseiller
// dans le diagramme de classes). Un étudiant n'a que ses propres droits.
import { Role } from './enums.ts';

const INCLUS: Readonly<Record<Role, readonly Role[]>> = {
  ETUDIANT: [Role.ETUDIANT],
  CONSEILLER: [Role.CONSEILLER],
  ADMINISTRATEUR: [Role.ADMINISTRATEUR, Role.CONSEILLER],
};

/** Vrai si un utilisateur de rôle `role` a les droits du rôle `requis`. */
export const aLeRole = (role: Role, requis: Role): boolean => INCLUS[role].includes(requis);
