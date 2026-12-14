// Phase 5 : prestations, factures, enregistrement des paiements, acompte, bilan, RIB.
import { randomUUID } from 'node:crypto';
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
let etudiant: Compte;
let autreEtudiant: Compte;
let conseiller: Compte;
let admin: Compte;
let dossier: { id: string };
let acompte: { id: string };
let conseil: { id: string };

beforeEach(async () => {
  await viderBase(t.prisma);
  t.compteurs.vider();
  t.emails.vider();
  t.recus.vider();
  etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
  autreEtudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
  conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
  admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
  dossier = await creerDossier(t.prisma, etudiant.id, conseiller.id, 'ATTENTE_ACOMPTE');
  acompte = await t.prisma.prestation.create({
    data: { libelle: 'Frais de dossier', prix: 3000, acompte: true },
  });
  conseil = await t.prisma.prestation.create({
    data: { libelle: 'Accompagnement visa', prix: 1500.5 },
  });
});

const agent = (c: Compte) => seConnecter(t.app, c.email);
const url = (chemin = '') => `/api/dossiers/${dossier.id}${chemin}`;
const statutDossier = async () =>
  (await t.prisma.dossier.findUniqueOrThrow({ where: { id: dossier.id } })).statut;

const emettre = async (
  corps: object = { type: 'ACOMPTE', lignes: [{ prestationId: acompte.id }] },
  c = admin,
) => (await agent(c)).post(url('/factures')).send(corps);
const payer = async (factureId: string, corps: object, c: Compte = admin) =>
  (await agent(c)).post(url(`/factures/${factureId}/paiements`)).send(corps);
const AUJOURDHUI = new Date().toISOString().slice(0, 10);
const especes = (montant: number) => ({ montant, mode: 'ESPECES', dateReception: AUJOURDHUI });

describe('prestations', () => {
  it('lecture pour l’équipe, écriture pour l’administrateur seul', async () => {
    const a = await agent(admin);
    const cree = await a.post('/api/prestations').send({ libelle: 'Traduction', prix: 250 });
    expect(cree.status).toBe(201);
    expect((await a.patch(`/api/prestations/${cree.body.id}`).send({ prix: 300 })).body.prix).toBe(
      '300',
    );
    expect((await (await agent(conseiller)).get('/api/prestations')).status).toBe(200);
    for (const c of [conseiller, etudiant]) {
      const x = await agent(c);
      expect((await x.post('/api/prestations').send({ libelle: 'X', prix: 1 })).status).toBe(403);
      expect((await x.delete(`/api/prestations/${cree.body.id}`)).status).toBe(403);
    }
    expect((await (await agent(etudiant)).get('/api/prestations')).status).toBe(403);
    expect((await a.post('/api/prestations').send({ libelle: '', prix: -1 })).status).toBe(400);
    expect((await a.delete(`/api/prestations/${cree.body.id}`)).status).toBe(204);
    expect((await a.delete(`/api/prestations/${randomUUID()}`)).status).toBe(404);
  });

  it('une prestation facturée ne se supprime pas : 409', async () => {
    await emettre();
    expect((await (await agent(admin)).delete(`/api/prestations/${acompte.id}`)).status).toBe(409);
  });
});

describe('factures', () => {
  it('émission par l’administrateur : numéro, lignes, total, prix copiés', async () => {
    const r = await emettre({
      type: 'SOLDE',
      lignes: [{ prestationId: conseil.id, quantite: 2 }, { prestationId: acompte.id }],
      dateEcheance: '2027-02-01',
    });
    expect(r.status).toBe(201);
    expect(r.body.numero).toMatch(/^FAC-\d{4}-0001$/);
    expect(r.body).toMatchObject({
      statut: 'EMISE',
      montantTotal: '6001',
      totalPaye: '0',
      resteDu: '6001',
      devise: 'MAD',
    });
    expect(r.body.lignes).toHaveLength(2);
    // Changer le tarif ensuite ne change pas la facture déjà émise.
    await t.prisma.prestation.update({ where: { id: conseil.id }, data: { prix: 1 } });
    expect(
      (await (await agent(etudiant)).get(url(`/factures/${r.body.id}`))).body.montantTotal,
    ).toBe('6001');
    const suivante = await emettre({ type: 'AUTRE', lignes: [{ prestationId: conseil.id }] });
    expect(suivante.body.numero).toMatch(/-0002$/);
    expect(
      t.emails.jobs.some((j) => j.nom === 'facture-emise' && j.job.destinataire === etudiant.email),
    ).toBe(true);
  });

  it('refuse conseiller et étudiant ; prestation inconnue ; un second acompte actif', async () => {
    expect((await emettre(undefined, conseiller as Compte)).status).toBe(403);
    expect(
      (await emettre({ type: 'ACOMPTE', lignes: [{ prestationId: randomUUID() }] })).status,
    ).toBe(422);
    expect((await emettre({ type: 'ACOMPTE', lignes: [] })).status).toBe(400);
    expect((await emettre()).status).toBe(201);
    expect((await emettre()).status).toBe(409);
  });

  it('étudiant : voit ses factures (liste du dossier et /moi), pas celles d’un autre', async () => {
    const f = (await emettre()).body;
    expect((await (await agent(etudiant)).get(url('/factures'))).body).toHaveLength(1);
    expect(
      (await (await agent(etudiant)).get('/api/moi/factures')).body.map(
        (x: { id: string }) => x.id,
      ),
    ).toEqual([f.id]);
    expect((await (await agent(autreEtudiant)).get('/api/moi/factures')).body).toEqual([]);
    expect((await (await agent(autreEtudiant)).get(url('/factures'))).status).toBe(403);
    expect((await (await agent(autreEtudiant)).get(url(`/factures/${f.id}`))).status).toBe(403);
    expect((await request(t.app.getHttpServer()).get(url('/factures'))).status).toBe(401);
    expect((await (await agent(admin)).get(url(`/factures/${randomUUID()}`))).status).toBe(404);
  });

  it('annulation : seulement sans paiement', async () => {
    const f = (await emettre()).body;
    expect((await (await agent(conseiller)).post(url(`/factures/${f.id}/annulation`))).status).toBe(
      403,
    );
    const a = await agent(admin);
    expect((await a.post(url(`/factures/${f.id}/annulation`))).body).toMatchObject({
      statut: 'ANNULEE',
      resteDu: '0',
    });
    expect((await a.post(url(`/factures/${f.id}/annulation`))).status).toBe(422);
    const g = (await emettre()).body; // l'acompte annulé n'empêche pas d'en émettre un autre
    await payer(g.id, especes(100));
    expect((await a.post(url(`/factures/${g.id}/annulation`))).status).toBe(422);
  });
});

describe('enregistrement des paiements', () => {
  it('réservé à l’administrateur : conseiller (même assigné) et étudiant reçoivent 403', async () => {
    const f = (await emettre()).body;
    for (const c of [conseiller, etudiant, autreEtudiant]) {
      expect((await payer(f.id, especes(100), c)).status).toBe(403);
    }
    expect(await t.prisma.paiement.count()).toBe(0);
  });

  it('paiement partiel puis complet de l’acompte : statuts, dossier, reçus planifiés, audit', async () => {
    const f = (await emettre()).body; // 3000
    const p1 = await payer(f.id, {
      montant: 1000,
      mode: 'VIREMENT',
      referenceVirement: 'VIR-1',
      dateReception: AUJOURDHUI,
    });
    expect(p1.status).toBe(201);
    expect(p1.body).toMatchObject({
      statut: 'PARTIELLEMENT_PAYEE',
      totalPaye: '1000',
      resteDu: '2000',
    });
    expect(await statutDossier()).toBe('ATTENTE_ACOMPTE');
    expect(t.recus.paiements).toHaveLength(1);

    const p2 = await payer(f.id, especes(2000));
    expect(p2.body).toMatchObject({ statut: 'PAYEE', resteDu: '0' });
    expect(await statutDossier()).toBe('DOCUMENTS_EN_COLLECTE');
    expect(t.recus.paiements).toHaveLength(2);
    const histo = await t.prisma.historiqueStatut.findFirstOrThrow({
      where: { dossierId: dossier.id },
    });
    expect(histo).toMatchObject({
      ancien: 'ATTENTE_ACOMPTE',
      nouveau: 'DOCUMENTS_EN_COLLECTE',
      auteurId: admin.id,
    });

    const audit = await t.prisma.journalAudit.findMany({
      where: { action: 'PAIEMENT_ENREGISTRE' },
    });
    expect(audit).toHaveLength(2);
    expect(audit.every((a) => a.acteurId === admin.id)).toBe(true);
    const enBase = await t.prisma.paiement.findMany({ where: { factureId: f.id } });
    expect(enBase.every((p) => p.enregistreParId === admin.id)).toBe(true);
  });

  it('un paiement partiel de l’acompte ne fait pas avancer le dossier ; une facture autre que l’acompte non plus', async () => {
    const solde = (await emettre({ type: 'SOLDE', lignes: [{ prestationId: conseil.id }] })).body;
    await payer(solde.id, especes(1500.5));
    expect(await statutDossier()).toBe('ATTENTE_ACOMPTE');
  });

  it('montant supérieur au reste dû, nul, négatif ou facture soldée : refusé', async () => {
    const f = (await emettre()).body;
    await payer(f.id, especes(2500));
    const trop = await payer(f.id, especes(500.01));
    expect(trop.status).toBe(422);
    expect(trop.body.code).toBe('MONTANT_SUPERIEUR_RESTE_DU');
    expect((await payer(f.id, especes(0))).status).toBe(400);
    expect((await payer(f.id, especes(-5))).status).toBe(400);
    expect((await payer(f.id, especes(500))).status).toBe(201);
    expect((await payer(f.id, especes(1))).body.code).toBe('MONTANT_SUPERIEUR_RESTE_DU');
    expect(await t.prisma.paiement.count()).toBe(2 + 1 - 1 + 0);
  });

  it('facture annulée : 422 FACTURE_ANNULEE', async () => {
    const f = (await emettre()).body;
    await (await agent(admin)).post(url(`/factures/${f.id}/annulation`));
    const r = await payer(f.id, especes(100));
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('FACTURE_ANNULEE');
  });

  it('virement sans référence, date future, mode inconnu : 400 ; facture d’un autre dossier : 404', async () => {
    const f = (await emettre()).body;
    expect(
      (await payer(f.id, { montant: 10, mode: 'VIREMENT', dateReception: AUJOURDHUI })).status,
    ).toBe(400);
    expect(
      (await payer(f.id, { montant: 10, mode: 'ESPECES', dateReception: '2999-01-01' })).status,
    ).toBe(400);
    expect(
      (await payer(f.id, { montant: 10, mode: 'CARTE', dateReception: AUJOURDHUI })).status,
    ).toBe(400);
    const autre = await creerDossier(t.prisma, autreEtudiant.id, conseiller.id, 'ATTENTE_ACOMPTE');
    const r = await (
      await agent(admin)
    )
      .post(`/api/dossiers/${autre.id}/factures/${f.id}/paiements`)
      .send(especes(10));
    expect(r.status).toBe(404);
  });

  it('deux paiements simultanés ne dépassent jamais le total', async () => {
    const f = (await emettre()).body;
    const a = await agent(admin);
    const envoyer = () => a.post(url(`/factures/${f.id}/paiements`)).send(especes(2000));
    const statuts = (await Promise.all([envoyer(), envoyer()])).map((r) => r.status).sort();
    expect(statuts).toEqual([201, 422]);
  });

  it('file de reçus indisponible : le paiement reste enregistré ; l’administrateur relance le reçu', async () => {
    const f = (await emettre()).body;
    t.recus.echec = true;
    const r = await payer(f.id, especes(100));
    expect(r.status).toBe(201);
    t.recus.echec = false;
    const paiement = await t.prisma.paiement.findFirstOrThrow();
    const a = await agent(admin);
    expect((await a.post(url(`/factures/${f.id}/paiements/${paiement.id}/recu`))).status).toBe(202);
    expect(t.recus.paiements).toEqual([paiement.id]);
    expect(
      (await (await agent(etudiant)).post(url(`/factures/${f.id}/paiements/${paiement.id}/recu`)))
        .status,
    ).toBe(403);
  });

  it('reçu : 404 tant qu’il n’est pas généré, puis URL signée de 5 minutes journalisée', async () => {
    const f = (await emettre()).body;
    await payer(f.id, especes(100));
    const paiement = await t.prisma.paiement.findFirstOrThrow();
    const chemin = url(`/factures/${f.id}/paiements/${paiement.id}/recu`);
    expect((await (await agent(etudiant)).get(chemin)).status).toBe(404);

    const cle = `dossiers/${dossier.id}/recus/${paiement.id}.pdf`;
    t.stockage.objets.set(cle, { contenu: Buffer.from('%PDF-1.4'), typeMime: 'application/pdf' });
    await t.prisma.paiement.update({ where: { id: paiement.id }, data: { cheminRecu: cle } });
    const ok = await (await agent(etudiant)).get(chemin);
    expect(ok.status).toBe(200);
    expect(ok.body.expireDansSecondes).toBe(300);
    expect(
      JSON.stringify((await (await agent(etudiant)).get(url('/factures'))).body),
    ).not.toContain(cle);
    expect(await t.prisma.journalAudit.count({ where: { action: 'RECU_CONSULTE' } })).toBe(1);
    expect((await (await agent(autreEtudiant)).get(chemin)).status).toBe(403);
  });

  it('RIB : coordonnées de l’agence et référence du dossier à indiquer', async () => {
    const r = await (await agent(etudiant)).get(url('/rib'));
    expect(r.status).toBe(200);
    expect(r.body.referenceVirement).toBe(
      (await t.prisma.dossier.findUniqueOrThrow({ where: { id: dossier.id } })).reference,
    );
    expect(r.body).toHaveProperty('configure');
    expect((await (await agent(autreEtudiant)).get(url('/rib'))).status).toBe(403);
  });
});

describe('bilan d’orientation et acceptation des recommandations', () => {
  let programme: { id: string };
  beforeEach(async () => {
    await t.prisma.dossier.update({ where: { id: dossier.id }, data: { statut: 'PROSPECT' } });
    const pays = await t.prisma.pays.create({ data: { code: 'FR', nom: 'France' } });
    const univ = await t.prisma.universite.create({
      data: { nom: 'U', ville: 'V', paysId: pays.id },
    });
    programme = await t.prisma.programme.create({
      data: { intitule: 'Master IA', niveau: 'Master', universiteId: univ.id },
    });
  });

  it('parcours : bilan, soumission, recommandations, acceptation → acompte émis → paiement → collecte', async () => {
    const e = await agent(etudiant);
    expect(
      (await e.put(url('/bilan')).send({ reponses: { domaine: 'informatique' } })).status,
    ).toBe(200);
    expect(await statutDossier()).toBe('BILAN_EN_COURS');
    expect((await e.post(url('/bilan/soumission'))).body.dateSoumission).not.toBeNull();
    expect(await statutDossier()).toBe('RECOMMANDATIONS_PROPOSEES');
    expect((await e.put(url('/bilan')).send({ reponses: {} })).status).toBe(422);

    // Pas de recommandation : l'acceptation est refusée.
    expect((await e.post(url('/bilan/reponse')).send({ accepte: true })).body.code).toBe(
      'RECOMMANDATIONS_ABSENTES',
    );
    expect(
      (await e.put(url('/bilan/recommandations')).send({ programmeIds: [programme.id] })).status,
    ).toBe(403);
    const c = await agent(conseiller);
    const reco = await c.put(url('/bilan/recommandations')).send({ programmeIds: [programme.id] });
    expect(reco.body.programmesRecommandes[0].intitule).toBe('Master IA');
    expect(
      (await c.put(url('/bilan/recommandations')).send({ programmeIds: [randomUUID()] })).status,
    ).toBe(422);

    const accepte = await e.post(url('/bilan/reponse')).send({ accepte: true });
    expect(accepte.body.accepteParEtudiant).toBe(true);
    expect(await statutDossier()).toBe('ATTENTE_ACOMPTE');
    const factures = (await e.get(url('/factures'))).body;
    expect(factures).toHaveLength(1);
    expect(factures[0]).toMatchObject({ type: 'ACOMPTE', montantTotal: '3000' });

    await payer(factures[0].id, especes(3000));
    expect(await statutDossier()).toBe('DOCUMENTS_EN_COLLECTE');
  });

  it('refus des recommandations : retour au bilan, qui peut être refait', async () => {
    await t.prisma.dossier.update({
      where: { id: dossier.id },
      data: { statut: 'BILAN_EN_COURS' },
    });
    const e = await agent(etudiant);
    await e.put(url('/bilan')).send({ reponses: { a: 1 } });
    await e.post(url('/bilan/soumission'));
    await e.post(url('/bilan/reponse')).send({ accepte: false });
    expect(await statutDossier()).toBe('BILAN_EN_COURS');
    expect((await e.put(url('/bilan')).send({ reponses: { a: 2 } })).status).toBe(200);
  });

  it('acceptation sans tarif d’acompte configuré : 422, rien n’est modifié', async () => {
    await t.prisma.prestation.update({ where: { id: acompte.id }, data: { acompte: false } });
    await t.prisma.dossier.update({
      where: { id: dossier.id },
      data: { statut: 'RECOMMANDATIONS_PROPOSEES' },
    });
    const bilan = await t.prisma.bilanOrientation.create({
      data: { dossierId: dossier.id, reponses: {}, dateSoumission: new Date() },
    });
    await t.prisma.bilanProgramme.create({
      data: { bilanId: bilan.id, programmeId: programme.id },
    });
    const r = await (await agent(etudiant)).post(url('/bilan/reponse')).send({ accepte: true });
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('ACOMPTE_NON_CONFIGURE');
    expect(await statutDossier()).toBe('RECOMMANDATIONS_PROPOSEES');
    expect(await t.prisma.facture.count()).toBe(0);
  });

  it('bilan soumis sans conseiller : l’assignation lance les recommandations', async () => {
    await t.prisma.dossier.update({ where: { id: dossier.id }, data: { conseillerId: null } });
    const e = await agent(etudiant);
    await e.put(url('/bilan')).send({ reponses: { a: 1 } });
    await e.post(url('/bilan/soumission'));
    expect(await statutDossier()).toBe('BILAN_EN_COURS');
    const r = await (
      await agent(admin)
    )
      .put(url('/conseiller'))
      .send({ conseillerId: conseiller.id });
    expect(r.status).toBe(200);
    expect(await statutDossier()).toBe('RECOMMANDATIONS_PROPOSEES');
  });

  it('accès : autre étudiant et sans session refusés ; /moi/dossier renvoie le dossier et ses candidatures', async () => {
    expect(
      (await (await agent(autreEtudiant)).put(url('/bilan')).send({ reponses: {} })).status,
    ).toBe(403);
    expect((await request(t.app.getHttpServer()).get(url('/bilan'))).status).toBe(401);
    const moi = await (await agent(etudiant)).get('/api/moi/dossier');
    expect(moi.body).toMatchObject({ id: dossier.id, candidatures: [] });
    expect((await (await agent(conseiller)).get('/api/moi/dossier')).status).toBe(403);
  });
});
