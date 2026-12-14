// Le seed produit des dossiers cohérents avec le diagramme d'états.
import { estTransitionAutorisee } from '@campusinfo/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/index.ts';
import { seed, STATUTS_DEMO } from '../prisma/seed.ts';
import { creerClientTest } from './client.ts';

const prisma: PrismaClient = creerClientTest();

beforeAll(() => seed(prisma, 'mot-de-passe-de-test'));
afterAll(() => prisma.$disconnect());

describe('données de démo', () => {
  it('crée 1 administrateur, 3 conseillers et 10 étudiants', async () => {
    const parRole = await prisma.utilisateur.groupBy({ by: ['role'], _count: true });
    const compte = Object.fromEntries(parRole.map((g) => [g.role, g._count]));
    expect(compte).toEqual({ ADMINISTRATEUR: 1, CONSEILLER: 3, ETUDIANT: 10 });
  });

  it('crée 10 dossiers aux statuts prévus', async () => {
    const dossiers = await prisma.dossier.findMany({ orderBy: { reference: 'asc' } });
    expect(dossiers.map((d) => d.statut)).toEqual(STATUTS_DEMO);
  });

  it('écrit un historique qui ne suit que des transitions du diagramme d’états', async () => {
    const dossiers = await prisma.dossier.findMany({
      include: { historiquesStatut: { orderBy: { date: 'asc' } } },
    });
    for (const dossier of dossiers) {
      const historique = dossier.historiquesStatut;
      expect(historique[0]).toMatchObject({ ancien: null, nouveau: 'PROSPECT' });
      for (let i = 1; i < historique.length; i++) {
        const { ancien, nouveau } = historique[i]!;
        expect(ancien).toBe(historique[i - 1]!.nouveau);
        expect(
          estTransitionAutorisee(ancien!, nouveau),
          `${dossier.reference} : ${ancien} → ${nouveau}`,
        ).toBe(true);
      }
      expect(historique.at(-1)!.nouveau).toBe(dossier.statut);
    }
  });

  it('n’assigne un conseiller qu’à partir de RECOMMANDATIONS_PROPOSEES', async () => {
    const nonAssignes = await prisma.dossier.findMany({ where: { conseillerId: null } });
    expect(nonAssignes.map((d) => d.statut).sort()).toEqual(['BILAN_EN_COURS', 'PROSPECT']);
  });

  it('ne stocke jamais d’URL comme chemin de fichier', async () => {
    const documents = await prisma.document.findMany({ where: { cheminStockage: { not: null } } });
    expect(documents.length).toBeGreaterThan(0);
    for (const document of documents) expect(document.cheminStockage).not.toMatch(/^https?:/);
  });

  it('trace chaque paiement enregistré dans le journal d’audit', async () => {
    const [paiements, audits] = await Promise.all([
      prisma.paiement.count(),
      prisma.journalAudit.count({ where: { action: 'PAIEMENT_ENREGISTRE' } }),
    ]);
    expect(paiements).toBeGreaterThan(0);
    expect(audits).toBe(paiements);
  });
});
