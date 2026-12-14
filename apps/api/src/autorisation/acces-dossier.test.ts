import { describe, expect, it } from 'vitest';
import { peutAccederAuDossier } from './acces-dossier.ts';

const ETUDIANT_A = 'etudiant-a';
const ETUDIANT_B = 'etudiant-b';
const CONSEILLER_1 = 'conseiller-1';
const CONSEILLER_2 = 'conseiller-2';
const ADMIN = 'admin';

const dossierDeA = { etudiantId: ETUDIANT_A, conseillerId: CONSEILLER_1 };
const dossierNonAssigne = { etudiantId: ETUDIANT_B, conseillerId: null };

describe('peutAccederAuDossier', () => {
  it.each([
    ['l’étudiant propriétaire', { id: ETUDIANT_A, role: 'ETUDIANT' }, dossierDeA, true],
    ['un autre étudiant', { id: ETUDIANT_B, role: 'ETUDIANT' }, dossierDeA, false],
    ['le conseiller assigné', { id: CONSEILLER_1, role: 'CONSEILLER' }, dossierDeA, true],
    ['un autre conseiller', { id: CONSEILLER_2, role: 'CONSEILLER' }, dossierDeA, false],
    [
      'un conseiller, dossier non assigné',
      { id: CONSEILLER_1, role: 'CONSEILLER' },
      dossierNonAssigne,
      false,
    ],
    ['l’administrateur', { id: ADMIN, role: 'ADMINISTRATEUR' }, dossierDeA, true],
    [
      'l’administrateur, dossier non assigné',
      { id: ADMIN, role: 'ADMINISTRATEUR' },
      dossierNonAssigne,
      true,
    ],
    // Un étudiant dont l'id serait celui du conseiller assigné n'en hérite pas les droits
    [
      'un étudiant avec l’id du conseiller',
      { id: CONSEILLER_1, role: 'ETUDIANT' },
      dossierDeA,
      false,
    ],
  ] as const)('%s → %s', (_, utilisateur, dossier, attendu) => {
    expect(peutAccederAuDossier(utilisateur, dossier)).toBe(attendu);
  });
});
