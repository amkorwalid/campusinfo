// Relances automatiques : acompte impayé, documents manquants, tâches du jour.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { type PrismaClient, trouverRelances } from '../src/index.ts';
import { creerClientTest, viderBase } from './client.ts';

const prisma: PrismaClient = creerClientTest();
beforeEach(() => viderBase(prisma));
afterAll(() => prisma.$disconnect());

const JOUR = 86_400_000;
const maintenant = new Date('2026-12-14T07:00:00Z');

const compte = (role: 'ETUDIANT' | 'CONSEILLER', n: number) =>
  prisma.utilisateur.create({
    data: {
      nom: 'N',
      prenom: 'P',
      email: `${role}${n}@example.test`,
      motDePasseHash: 'x',
      role,
      ...(role === 'ETUDIANT'
        ? { etudiant: { create: { consentementDonnees: new Date() } } }
        : { conseiller: { create: {} } }),
    },
  });

const dossierDe = async (statut: 'ATTENTE_ACOMPTE' | 'DOCUMENTS_EN_COLLECTE') => {
  const e = await compte('ETUDIANT', 1);
  const c = await compte('CONSEILLER', 1);
  const d = await prisma.dossier.create({
    data: { reference: 'CI-2026-0001', etudiantId: e.id, conseillerId: c.id, statut },
  });
  return { e, c, d };
};

describe('trouverRelances', () => {
  it('relance l’acompte impayé depuis plus de 3 jours, pas avant, pas une fois payé', async () => {
    const { e, d } = await dossierDe('ATTENTE_ACOMPTE');
    const facture = await prisma.facture.create({
      data: {
        numero: 'FAC-2026-0001',
        type: 'ACOMPTE',
        montantTotal: 3000,
        dossierId: d.id,
        dateEmission: new Date(maintenant.getTime() - 2 * JOUR),
      },
    });
    expect(await trouverRelances(prisma, maintenant)).toEqual([]);
    await prisma.facture.update({
      where: { id: facture.id },
      data: { dateEmission: new Date(maintenant.getTime() - 4 * JOUR) },
    });
    const relances = await trouverRelances(prisma, maintenant);
    expect(relances).toHaveLength(1);
    expect(relances[0]).toMatchObject({ utilisateurId: e.id, type: 'FACTURE' });
    expect(relances[0]!.message).toContain('FAC-2026-0001');
    await prisma.facture.update({ where: { id: facture.id }, data: { statut: 'PAYEE' } });
    expect(await trouverRelances(prisma, maintenant)).toEqual([]);
  });

  it('relance les documents obligatoires manquants pendant la collecte seulement', async () => {
    const { e, d } = await dossierDe('DOCUMENTS_EN_COLLECTE');
    const pays = await prisma.pays.create({ data: { nom: 'France', code: 'FR' } });
    const requis = await prisma.documentRequis.create({
      data: { type: 'PASSEPORT', obligatoire: true, paysId: pays.id },
    });
    await prisma.document.create({
      data: { type: 'PASSEPORT', dossierId: d.id, documentRequisId: requis.id },
    });
    const relances = await trouverRelances(prisma, maintenant);
    expect(relances).toMatchObject([{ utilisateurId: e.id, type: 'DOCUMENT' }]);
    await prisma.document.updateMany({ data: { statut: 'VALIDE' } });
    expect(await trouverRelances(prisma, maintenant)).toEqual([]);
  });

  it('prévient le conseiller de ses tâches échues, pas des futures ni des terminées', async () => {
    const { c, d } = await dossierDe('ATTENTE_ACOMPTE');
    const base = { dossierId: d.id, conseillerId: c.id };
    await prisma.tache.createMany({
      data: [
        { ...base, titre: 'Aujourd’hui', echeance: new Date('2026-12-14') },
        { ...base, titre: 'En retard', echeance: new Date('2026-12-01') },
        { ...base, titre: 'Demain', echeance: new Date('2026-12-15') },
        { ...base, titre: 'Finie', echeance: new Date('2026-12-01'), terminee: true },
        { ...base, titre: 'Sans date' },
      ],
    });
    const relances = await trouverRelances(prisma, maintenant);
    expect(relances).toMatchObject([{ utilisateurId: c.id, type: 'RAPPEL' }]);
    expect(relances[0]!.message).toContain('2 tâches');
  });

  it('ne renvoie pas une relance déjà envoyée dans le délai (7 jours ; 1 jour pour les tâches)', async () => {
    const { e, c, d } = await dossierDe('DOCUMENTS_EN_COLLECTE');
    await prisma.tache.create({
      data: { dossierId: d.id, conseillerId: c.id, titre: 'T', echeance: new Date('2026-12-01') },
    });
    const [rappel] = await trouverRelances(prisma, maintenant);
    expect(rappel).toBeDefined();
    await prisma.notification.create({
      data: {
        utilisateurId: c.id,
        type: 'RAPPEL',
        canal: 'APPLICATION',
        message: rappel!.message,
        dateCreation: new Date(maintenant.getTime() - 2 * 3_600_000),
      },
    });
    expect(await trouverRelances(prisma, maintenant)).toEqual([]);
    expect(await trouverRelances(prisma, new Date(maintenant.getTime() + JOUR))).toHaveLength(1);
    expect(e.id).toBeDefined();
  });
});
