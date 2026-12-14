import { describe, expect, it } from 'vitest';
import { Role } from './enums.ts';
import { aLeRole } from './roles.ts';

describe('aLeRole', () => {
  it.each([
    [Role.ETUDIANT, Role.ETUDIANT, true],
    [Role.ETUDIANT, Role.CONSEILLER, false],
    [Role.ETUDIANT, Role.ADMINISTRATEUR, false],
    [Role.CONSEILLER, Role.CONSEILLER, true],
    [Role.CONSEILLER, Role.ADMINISTRATEUR, false],
    [Role.CONSEILLER, Role.ETUDIANT, false],
    [Role.ADMINISTRATEUR, Role.ADMINISTRATEUR, true],
    [Role.ADMINISTRATEUR, Role.CONSEILLER, true],
    [Role.ADMINISTRATEUR, Role.ETUDIANT, false],
  ])('%s a les droits %s : %s', (role, requis, attendu) => {
    expect(aLeRole(role, requis)).toBe(attendu);
  });
});
