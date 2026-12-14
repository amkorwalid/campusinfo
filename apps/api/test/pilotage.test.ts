// Phase 9 : journal d'audit, tableau de pilotage, exports CSV (administrateur seul).
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type AppTest, demarrerAppTest, viderBase } from './app-test.ts';
import { creerDossier, creerUtilisateur, seConnecter } from './fixtures.ts';

let t: AppTest;
beforeAll(async () => {
  t = await demarrerAppTest();
});
afterAll(() => t.app.close());

interface Compte {
  id: string;
  email: string;
}
let admin: Compte;
let conseiller: Compte;
let etudiant: Compte;
let dossier: { id: string; reference: string };

const aujourdhui = new Date();
const jour = aujourdhui.toISOString().slice(0, 10);

beforeEach(async () => {
  await viderBase(t.prisma);
  t.compteurs.vider();
  admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
  conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
  etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
  dossier = await creerDossier(t.prisma, etudiant.id, conseiller.id, 'DOCUMENTS_EN_COLLECTE');
});

const agent = (c: Compte) => seConnecter(t.app, c.email);
const ROUTES = [
  '/api/admin/audit',
  '/api/admin/audit/filtres',
  '/api/admin/pilotage',
  '/api/admin/exports/dossiers.csv',
  '/api/admin/exports/factures.csv',
  '/api/admin/exports/paiements.csv',
  '/api/admin/exports/journal.csv',
];

const facturer = async (
  total: number,
  paye: number,
  statut: 'EMISE' | 'PARTIELLEMENT_PAYEE' | 'PAYEE',
  numero: string,
) => {
  const facture = await t.prisma.facture.create({
    data: { numero, type: 'SOLDE', montantTotal: total, statut, dossierId: dossier.id },
  });
  if (paye > 0) {
    await t.prisma.paiement.create({
      data: {
        factureId: facture.id,
        montant: paye,
        mode: 'ESPECES',
        dateReception: aujourdhui,
        enregistreParId: admin.id,
      },
    });
  }
  return facture;
};

describe('accès', () => {
  it('étudiant et conseiller : 403 ; sans session : 401 — sur chaque route', async () => {
    for (const compte of [etudiant, conseiller]) {
      const a = await agent(compte);
      for (const route of ROUTES) expect((await a.get(route)).status, route).toBe(403);
    }
    for (const route of ROUTES)
      expect((await request(t.app.getHttpServer()).get(route)).status, route).toBe(401);
  });
});

describe('journal d’audit', () => {
  beforeEach(async () => {
    await t.prisma.journalAudit.createMany({
      data: [
        {
          action: 'PAIEMENT_ENREGISTRE',
          entite: 'Paiement',
          acteurId: admin.id,
          adresseIP: '10.0.0.1',
        },
        { action: 'DOCUMENT_CONSULTE', entite: 'Document', acteurId: conseiller.id },
        { action: 'UTILISATEUR_CREE', entite: 'Utilisateur', acteurId: admin.id },
      ],
    });
  });

  it('liste du plus récent au plus ancien, avec filtres et curseur', async () => {
    const a = await agent(admin);
    const tout = (await a.get('/api/admin/audit')).body;
    expect(tout.lignes.map((l: { action: string }) => l.action)).toEqual([
      'UTILISATEUR_CREE',
      'DOCUMENT_CONSULTE',
      'PAIEMENT_ENREGISTRE',
    ]);
    expect(tout.lignes[0].acteur).toMatchObject({ id: admin.id, role: 'ADMINISTRATEUR' });
    expect(JSON.stringify(tout)).not.toContain('motDePasse');

    const page1 = (await a.get('/api/admin/audit?limite=2')).body;
    expect(page1.lignes).toHaveLength(2);
    const page2 = (await a.get(`/api/admin/audit?limite=2&avant=${page1.curseurSuivant}`)).body;
    expect(page2.lignes.map((l: { action: string }) => l.action)).toEqual(['PAIEMENT_ENREGISTRE']);
    expect(page2.curseurSuivant).toBeNull();

    expect((await a.get('/api/admin/audit?entite=Document')).body.lignes).toHaveLength(1);
    expect((await a.get(`/api/admin/audit?acteurId=${conseiller.id}`)).body.lignes).toHaveLength(1);
    expect((await a.get(`/api/admin/audit?du=${jour}&au=${jour}`)).body.lignes).toHaveLength(3);
    expect((await a.get('/api/admin/audit?du=2000-01-01&au=2000-01-02')).body.lignes).toHaveLength(
      0,
    );
    expect((await a.get('/api/admin/audit?limite=0')).status).toBe(400);
    expect((await a.get('/api/admin/audit?acteurId=x')).status).toBe(400);
  });

  it('propose les actions et entités présentes comme filtres', async () => {
    const f = (await (await agent(admin)).get('/api/admin/audit/filtres')).body;
    expect(f.actions).toEqual(['DOCUMENT_CONSULTE', 'PAIEMENT_ENREGISTRE', 'UTILISATEUR_CREE']);
    expect(f.entites).toEqual(['Document', 'Paiement', 'Utilisateur']);
  });
});

describe('tableau de pilotage', () => {
  it('compte les dossiers par statut, la charge des conseillers et les dossiers sans conseiller', async () => {
    const autre = await creerUtilisateur(t.prisma, 'ETUDIANT');
    await creerDossier(t.prisma, autre.id, null, 'ATTENTE_ACOMPTE');
    const e3 = await creerUtilisateur(t.prisma, 'ETUDIANT');
    await creerDossier(t.prisma, e3.id, conseiller.id, 'ARCHIVE');
    const p = (await (await agent(admin)).get('/api/admin/pilotage')).body;
    expect(p.dossiersParStatut).toEqual(
      expect.arrayContaining([
        { statut: 'DOCUMENTS_EN_COLLECTE', nombre: 1 },
        { statut: 'ATTENTE_ACOMPTE', nombre: 1 },
        { statut: 'ARCHIVE', nombre: 1 },
      ]),
    );
    expect(p.chargeConseillers).toEqual([
      expect.objectContaining({ id: conseiller.id, dossiersActifs: 1 }),
    ]); // l'archivé ne compte pas
    expect(p.dossiersSansConseiller).toBe(1);
  });

  it('encaissements du mois et par mode, factures impayées avec reste dû exact', async () => {
    await facturer(1000, 400.1, 'PARTIELLEMENT_PAYEE', 'FAC-T-1');
    await facturer(500, 0, 'EMISE', 'FAC-T-2');
    await facturer(300, 300, 'PAYEE', 'FAC-T-3');
    const annulee = await facturer(900, 0, 'EMISE', 'FAC-T-4');
    await t.prisma.facture.update({ where: { id: annulee.id }, data: { statut: 'ANNULEE' } });

    const p = (await (await agent(admin)).get('/api/admin/pilotage')).body;
    expect(p.encaissements.moisCourant).toBe('700.10');
    expect(p.encaissements.parMode).toEqual([{ mode: 'ESPECES', montant: '700.10' }]);
    expect(p.encaissements.parMois).toHaveLength(6);
    expect(p.encaissements.parMois.at(-1)).toEqual({ mois: jour.slice(0, 7), montant: '700.10' });
    expect(p.facturesImpayees.nombre).toBe(2);
    expect(p.facturesImpayees.montantRestant).toBe('1099.90');
    expect(
      p.facturesImpayees.plusAnciennes.map((f: { numero: string; resteDu: string }) => [
        f.numero,
        f.resteDu,
      ]),
    ).toEqual([
      ['FAC-T-1', '599.90'],
      ['FAC-T-2', '500.00'],
    ]);
  });

  it('documents à valider et rendez-vous à venir', async () => {
    await t.prisma.document.create({
      data: { type: 'PASSEPORT', statut: 'SOUMIS', dossierId: dossier.id },
    });
    await t.prisma.rendezVous.create({
      data: {
        dateHeure: new Date(Date.now() + 86_400_000),
        canal: 'AGENCE',
        etudiantId: etudiant.id,
        conseillerId: conseiller.id,
      },
    });
    const p = (await (await agent(admin)).get('/api/admin/pilotage')).body;
    expect(p.documentsAValider).toBe(1);
    expect(p.rendezVousAVenir).toBe(1);
  });
});

describe('exports CSV', () => {
  it('dossiers : en-têtes français, BOM, type et nom de fichier, export tracé', async () => {
    const r = await (await agent(admin)).get('/api/admin/exports/dossiers.csv');
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toContain('text/csv');
    expect(r.headers['content-disposition']).toMatch(
      /^attachment; filename="dossiers-\d{4}-\d{2}-\d{2}\.csv"$/,
    );
    expect(r.text.startsWith('﻿Référence;Statut;')).toBe(true);
    expect(r.text).toContain(dossier.reference);
    expect(r.text).toContain(etudiant.email);
    expect(
      await t.prisma.journalAudit.count({
        where: { action: 'EXPORT_CSV', entite: 'dossiers', acteurId: admin.id },
      }),
    ).toBe(1);
  });

  it('factures et paiements : montants à deux décimales', async () => {
    await facturer(1000, 250.5, 'PARTIELLEMENT_PAYEE', 'FAC-T-9');
    const a = await agent(admin);
    const factures = (await a.get('/api/admin/exports/factures.csv')).text;
    expect(factures).toContain('FAC-T-9;');
    expect(factures).toContain(';1000.00;250.50;MAD;');
    const paiements = (await a.get('/api/admin/exports/paiements.csv')).text;
    expect(paiements).toContain(';FAC-T-9;');
    expect(paiements).toContain(';250.50;MAD;ESPECES;');
  });

  it('un nom commençant par « = » est neutralisé (injection de formule)', async () => {
    await t.prisma.utilisateur.update({
      where: { id: etudiant.id },
      data: { prenom: '=HYPERLINK("http://x")' },
    });
    const csv = (await (await agent(admin)).get('/api/admin/exports/dossiers.csv')).text;
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).not.toMatch(/;=HYPERLINK/);
  });

  it('journal : applique les filtres', async () => {
    await t.prisma.journalAudit.createMany({
      data: [
        { action: 'A1', entite: 'Document', acteurId: admin.id },
        { action: 'A2', entite: 'Paiement', acteurId: admin.id },
      ],
    });
    const csv = (await (await agent(admin)).get('/api/admin/exports/journal.csv?entite=Paiement'))
      .text;
    expect(csv).toContain(';A2;');
    expect(csv).not.toContain(';A1;');
  });
});
