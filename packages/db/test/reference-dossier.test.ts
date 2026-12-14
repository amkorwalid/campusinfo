// Références de dossier : CI-<année>-<numéro>, uniques même quand les inscriptions sont simultanées.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { type PrismaClient, prochaineReferenceDossier } from '../src/index.ts';
import { creerClientTest, viderBase } from './client.ts';

const prisma: PrismaClient = creerClientTest();

beforeEach(() => viderBase(prisma));
afterAll(() => prisma.$disconnect());

describe('prochaineReferenceDossier', () => {
  it('numérote à partir de 1 sur 4 chiffres', async () => {
    const date = new Date('2026-03-01');
    expect(await prochaineReferenceDossier(prisma, date)).toBe('CI-2026-0001');
    expect(await prochaineReferenceDossier(prisma, date)).toBe('CI-2026-0002');
  });

  it('repart de 1 chaque année', async () => {
    await prochaineReferenceDossier(prisma, new Date('2026-12-31'));
    expect(await prochaineReferenceDossier(prisma, new Date('2027-01-02'))).toBe('CI-2027-0001');
  });

  it('ne donne jamais deux fois la même référence à des transactions simultanées', async () => {
    const date = new Date('2026-06-01');
    const references = await Promise.all(
      Array.from({ length: 10 }, () =>
        prisma.$transaction((tx) => prochaineReferenceDossier(tx, date)),
      ),
    );
    expect(new Set(references).size).toBe(10);
  });
});
