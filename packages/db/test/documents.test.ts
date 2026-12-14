// Expiration quotidienne des documents (tâche planifiée du worker).
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { expirerDocuments, type PrismaClient } from '../src/index.ts';
import { creerClientTest, viderBase } from './client.ts';

const prisma: PrismaClient = creerClientTest();

beforeEach(() => viderBase(prisma));
afterAll(() => prisma.$disconnect());

const creerDossier = async () => {
  const utilisateur = await prisma.utilisateur.create({
    data: {
      nom: 'N',
      prenom: 'P',
      email: 'etudiant@example.test',
      motDePasseHash: 'x',
      role: 'ETUDIANT',
      etudiant: { create: { consentementDonnees: new Date() } },
    },
  });
  return prisma.dossier.create({ data: { reference: 'CI-2026-0001', etudiantId: utilisateur.id } });
};

const jour = (decalage: number) => new Date(Date.now() + decalage * 86_400_000);

describe('expirerDocuments', () => {
  it('passe à EXPIRE les documents validés dont la date est dépassée, pas les autres', async () => {
    const dossier = await creerDossier();
    const base = { dossierId: dossier.id, version: 1, cheminStockage: 'k' };
    const [passe, aujourdhui, futur, sansDate, soumis] = await Promise.all([
      prisma.document.create({
        data: { ...base, type: 'PASSEPORT', statut: 'VALIDE', dateExpiration: jour(-1) },
      }),
      prisma.document.create({
        data: { ...base, type: 'CIN', statut: 'VALIDE', dateExpiration: jour(0) },
      }),
      prisma.document.create({
        data: { ...base, type: 'DIPLOME', statut: 'VALIDE', dateExpiration: jour(30) },
      }),
      prisma.document.create({ data: { ...base, type: 'CV', statut: 'VALIDE' } }),
      prisma.document.create({
        data: { ...base, type: 'AUTRE', statut: 'SOUMIS', dateExpiration: jour(-5) },
      }),
    ]);

    expect(await expirerDocuments(prisma)).toBe(1);
    const statuts = async (...docs: { id: string }[]) =>
      (await prisma.document.findMany({ where: { id: { in: docs.map((d) => d.id) } } }))
        .sort((a, b) => a.type.localeCompare(b.type))
        .map((d) => [d.type, d.statut]);
    expect(await statuts(passe, aujourdhui, futur, sansDate, soumis)).toEqual([
      ['AUTRE', 'SOUMIS'],
      ['CIN', 'VALIDE'], // expire demain : le jour même, il est encore valable
      ['CV', 'VALIDE'],
      ['DIPLOME', 'VALIDE'],
      ['PASSEPORT', 'EXPIRE'],
    ]);
  });

  it('est idempotente', async () => {
    const dossier = await creerDossier();
    await prisma.document.create({
      data: {
        dossierId: dossier.id,
        type: 'PASSEPORT',
        statut: 'VALIDE',
        version: 1,
        dateExpiration: jour(-1),
      },
    });
    expect(await expirerDocuments(prisma)).toBe(1);
    expect(await expirerDocuments(prisma)).toBe(0);
  });

  it('ne touche pas une ancienne version déjà remplacée', async () => {
    const dossier = await creerDossier();
    const v1 = await prisma.document.create({
      data: {
        dossierId: dossier.id,
        type: 'PASSEPORT',
        statut: 'VALIDE',
        version: 1,
        dateExpiration: jour(-10),
      },
    });
    await prisma.document.create({
      data: {
        dossierId: dossier.id,
        type: 'PASSEPORT',
        statut: 'EN_ATTENTE',
        version: 2,
        versionPrecedenteId: v1.id,
      },
    });
    expect(await expirerDocuments(prisma)).toBe(0);
    expect((await prisma.document.findUniqueOrThrow({ where: { id: v1.id } })).statut).toBe(
      'VALIDE',
    );
  });

  it('s’exécute à la date donnée', async () => {
    const dossier = await creerDossier();
    await prisma.document.create({
      data: {
        dossierId: dossier.id,
        type: 'PASSEPORT',
        statut: 'VALIDE',
        version: 1,
        dateExpiration: new Date('2027-01-01'),
      },
    });
    expect(await expirerDocuments(prisma, new Date('2027-01-01T23:00:00Z'))).toBe(0);
    expect(await expirerDocuments(prisma, new Date('2027-01-02T00:30:00Z'))).toBe(1);
  });
});
