// Numéros de facture et données du reçu lues par le worker.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { chargerDonneesRecu, type PrismaClient, prochainNumeroFacture } from '../src/index.ts';
import { creerClientTest, viderBase } from './client.ts';

const prisma: PrismaClient = creerClientTest();
beforeEach(() => viderBase(prisma));
afterAll(() => prisma.$disconnect());

describe('prochainNumeroFacture', () => {
  it('numérote FAC-<année>-0001, repart de 1 chaque année, sans doublon en parallèle', async () => {
    expect(await prochainNumeroFacture(prisma, new Date('2026-05-01'))).toBe('FAC-2026-0001');
    expect(await prochainNumeroFacture(prisma, new Date('2026-06-01'))).toBe('FAC-2026-0002');
    expect(await prochainNumeroFacture(prisma, new Date('2027-01-02'))).toBe('FAC-2027-0001');
    const numeros = await Promise.all(
      Array.from({ length: 8 }, () =>
        prisma.$transaction((tx) => prochainNumeroFacture(tx, new Date('2028-03-01'))),
      ),
    );
    expect(new Set(numeros).size).toBe(8);
  });
});

describe('chargerDonneesRecu', () => {
  it('donne les montants après chaque paiement et les lignes de la facture', async () => {
    const u = await prisma.utilisateur.create({
      data: {
        nom: 'B',
        prenom: 'Salma',
        email: 'e@example.test',
        motDePasseHash: 'x',
        role: 'ETUDIANT',
        etudiant: { create: { consentementDonnees: new Date() } },
      },
    });
    const admin = await prisma.utilisateur.create({
      data: {
        nom: 'A',
        prenom: 'A',
        email: 'a@example.test',
        motDePasseHash: 'x',
        role: 'ADMINISTRATEUR',
      },
    });
    const dossier = await prisma.dossier.create({
      data: { reference: 'CI-2026-0001', etudiantId: u.id },
    });
    const prestation = await prisma.prestation.create({ data: { libelle: 'Frais', prix: 3000 } });
    const facture = await prisma.facture.create({
      data: {
        numero: 'FAC-2026-0001',
        type: 'ACOMPTE',
        montantTotal: 3000,
        dossierId: dossier.id,
        lignes: { create: [{ prestationId: prestation.id, prixUnitaire: 3000 }] },
      },
    });
    const base = {
      factureId: facture.id,
      enregistreParId: admin.id,
      mode: 'ESPECES' as const,
      dateReception: new Date('2026-12-01'),
    };
    const p1 = await prisma.paiement.create({ data: { ...base, montant: 1000 } });
    const p2 = await prisma.paiement.create({ data: { ...base, montant: 500.5 } });

    const r1 = await chargerDonneesRecu(prisma, p1.id);
    expect(r1).toMatchObject({
      montant: '1000.00',
      totalPaye: '1000.00',
      resteDu: '2000.00',
      numeroFacture: 'FAC-2026-0001',
      referenceDossier: 'CI-2026-0001',
    });
    expect(r1?.lignes).toEqual([{ libelle: 'Frais', quantite: 1, prixUnitaire: '3000.00' }]);
    expect(r1?.etudiant).toMatchObject({ prenom: 'Salma', email: 'e@example.test' });
    expect(await chargerDonneesRecu(prisma, p2.id)).toMatchObject({
      totalPaye: '1500.50',
      resteDu: '1499.50',
    });
    expect(await chargerDonneesRecu(prisma, '00000000-0000-7000-8000-000000000000')).toBeNull();
  });
});
