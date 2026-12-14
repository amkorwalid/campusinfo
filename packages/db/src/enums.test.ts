// Les énumérations de @campusinfo/shared (utilisées par web) doivent rester identiques à celles du
// schéma Prisma. Si ce test échoue, mettre à jour packages/shared/src/enums.ts ou schema.prisma.
import * as partagees from '@campusinfo/shared';
import { describe, expect, it } from 'vitest';
import * as prisma from './generated/prisma/enums.ts';

const nomsPrisma = Object.keys(prisma).filter((nom) => /^[A-Z]/.test(nom));

describe('énumérations partagées = énumérations Prisma', () => {
  it('chaque énumération Prisma existe dans @campusinfo/shared', () => {
    const absentes = nomsPrisma.filter((nom) => !(nom in partagees));
    expect(absentes).toEqual([]);
  });

  it.each(nomsPrisma)('%s a les mêmes valeurs, dans le même ordre', (nom) => {
    const valeursPrisma = Object.values(prisma[nom as keyof typeof prisma]);
    const valeursPartagees = Object.values(partagees[nom as keyof typeof partagees] as object);
    expect(valeursPartagees).toEqual(valeursPrisma);
  });
});
