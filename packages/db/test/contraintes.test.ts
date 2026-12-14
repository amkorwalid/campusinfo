// Contraintes posées en base, au-delà des clés : index partiels et CHECK de la migration initiale.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/index.ts';
import { creerClientTest, viderBase } from './client.ts';

const prisma: PrismaClient = creerClientTest();

let n = 0;
const creerUtilisateur = (role: 'ETUDIANT' | 'CONSEILLER') =>
  prisma.utilisateur.create({
    data: {
      nom: 'Test',
      prenom: `Utilisateur${++n}`,
      email: `test${n}@example.test`,
      motDePasseHash: 'hash',
      role,
      ...(role === 'ETUDIANT'
        ? { etudiant: { create: { consentementDonnees: new Date() } } }
        : { conseiller: { create: {} } }),
    },
  });

const creerDossier = (etudiantId: string, statut: 'PROSPECT' | 'ARCHIVE' = 'PROSPECT') =>
  prisma.dossier.create({ data: { reference: `TEST-${++n}`, etudiantId, statut } });

beforeEach(() => viderBase(prisma));
afterAll(() => prisma.$disconnect());

describe('un seul dossier actif par étudiant', () => {
  it('refuse un second dossier actif', async () => {
    const etudiant = await creerUtilisateur('ETUDIANT');
    await creerDossier(etudiant.id);
    await expect(creerDossier(etudiant.id)).rejects.toMatchObject({ code: 'P2002' });
  });

  it('accepte un nouveau dossier quand le précédent est archivé', async () => {
    const etudiant = await creerUtilisateur('ETUDIANT');
    const ancien = await creerDossier(etudiant.id);
    await prisma.dossier.update({ where: { id: ancien.id }, data: { statut: 'ARCHIVE' } });
    await expect(creerDossier(etudiant.id)).resolves.toBeDefined();
  });

  it('accepte plusieurs dossiers archivés', async () => {
    const etudiant = await creerUtilisateur('ETUDIANT');
    await creerDossier(etudiant.id, 'ARCHIVE');
    await expect(creerDossier(etudiant.id, 'ARCHIVE')).resolves.toBeDefined();
  });
});

describe('une seule offre choisie par dossier', () => {
  it('refuse une seconde candidature avec offreChoisie', async () => {
    const etudiant = await creerUtilisateur('ETUDIANT');
    const dossier = await creerDossier(etudiant.id);
    const pays = await prisma.pays.create({
      data: {
        code: 'XT',
        nom: 'Test',
        universites: {
          create: {
            nom: 'U',
            ville: 'V',
            programmes: {
              create: [
                { intitule: 'P1', niveau: 'L' },
                { intitule: 'P2', niveau: 'M' },
              ],
            },
          },
        },
      },
      include: { universites: { include: { programmes: true } } },
    });
    const [p1, p2] = pays.universites[0]!.programmes;
    await prisma.candidature.create({
      data: { dossierId: dossier.id, programmeId: p1!.id, offreChoisie: true },
    });
    await expect(
      prisma.candidature.create({
        data: { dossierId: dossier.id, programmeId: p2!.id, offreChoisie: true },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
    await expect(
      prisma.candidature.create({
        data: { dossierId: dossier.id, programmeId: p2!.id, offreChoisie: false },
      }),
    ).resolves.toBeDefined();
  });
});

describe('contraintes CHECK', () => {
  it('refuse un rendez-vous sans étudiant ni prospect identifié', async () => {
    const conseiller = await creerUtilisateur('CONSEILLER');
    const base = { conseillerId: conseiller.id, dateHeure: new Date(), canal: 'AGENCE' as const };
    await expect(prisma.rendezVous.create({ data: base })).rejects.toThrow();
    await expect(
      prisma.rendezVous.create({ data: { ...base, nomProspect: 'Sans téléphone' } }),
    ).rejects.toThrow();
    await expect(
      prisma.rendezVous.create({
        data: { ...base, nomProspect: 'Prospect', telephoneProspect: '+212600000000' },
      }),
    ).resolves.toBeDefined();
  });

  it('refuse un paiement nul ou négatif', async () => {
    const etudiant = await creerUtilisateur('ETUDIANT');
    const admin = await creerUtilisateur('CONSEILLER');
    const dossier = await creerDossier(etudiant.id);
    const facture = await prisma.facture.create({
      data: { numero: 'FAC-TEST', type: 'ACOMPTE', montantTotal: '100.00', dossierId: dossier.id },
    });
    const paiement = (montant: string) =>
      prisma.paiement.create({
        data: {
          factureId: facture.id,
          montant,
          mode: 'ESPECES',
          dateReception: new Date(),
          enregistreParId: admin.id,
        },
      });
    await expect(paiement('0')).rejects.toThrow();
    await expect(paiement('-10')).rejects.toThrow();
    await expect(paiement('50.00')).resolves.toBeDefined();
  });
});
