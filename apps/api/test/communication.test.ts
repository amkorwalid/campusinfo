// Phase 6 : notifications, messagerie, rendez-vous, tâches, jobs en échec.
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
let autreConseiller: Compte;
let admin: Compte;
let dossier: { id: string };

beforeEach(async () => {
  await viderBase(t.prisma);
  t.compteurs.vider();
  t.emails.vider();
  t.whatsapp.messages.length = 0;
  etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
  autreEtudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
  conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
  autreConseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
  admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
  dossier = await creerDossier(t.prisma, etudiant.id, conseiller.id, 'DOCUMENTS_EN_COLLECTE');
  await t.prisma.utilisateur.update({
    where: { id: etudiant.id },
    data: { telephone: '+212600000001' },
  });
});

const agent = (c: Compte) => seConnecter(t.app, c.email);
const messages = (id = dossier.id) => `/api/dossiers/${id}/messages`;
const dansJours = (n: number, heure = 10) => {
  const d = new Date(Date.now() + n * 86_400_000);
  d.setUTCHours(heure, 0, 0, 0);
  return d.toISOString();
};

describe('messagerie du dossier', () => {
  it('étudiant, conseiller assigné et administrateur échangent ; les autres sont refusés', async () => {
    const e = await agent(etudiant);
    expect((await e.post(messages()).send({ contenu: 'Bonjour' })).status).toBe(201);
    expect(
      (await (await agent(conseiller)).post(messages()).send({ contenu: 'Bonjour Aya' })).status,
    ).toBe(201);
    expect((await (await agent(admin)).get(messages())).body).toHaveLength(2);
    for (const intrus of [autreEtudiant, autreConseiller]) {
      const x = await agent(intrus);
      expect((await x.get(messages())).status).toBe(403);
      expect((await x.post(messages()).send({ contenu: 'Hop' })).status).toBe(403);
      expect((await x.post(`${messages()}/lus`)).status).toBe(403);
    }
    expect((await e.get(messages(randomUUID()))).status).toBe(404);
    expect((await request(t.app.getHttpServer()).get(messages())).status).toBe(401);
  });

  it('refuse un message vide ou trop long sans citer la valeur', async () => {
    const e = await agent(etudiant);
    expect((await e.post(messages()).send({ contenu: '   ' })).status).toBe(400);
    const trop = await e.post(messages()).send({ contenu: 'x'.repeat(5001) });
    expect(trop.status).toBe(400);
    expect(JSON.stringify(trop.body)).not.toContain('xxxxx');
  });

  it('prévient l’autre partie par notification, email et WhatsApp, via les files', async () => {
    await (await agent(conseiller)).post(messages()).send({ contenu: 'Pensez au passeport' });
    const notif = await t.prisma.notification.findFirstOrThrow({
      where: { utilisateurId: etudiant.id },
    });
    expect(notif).toMatchObject({ type: 'MESSAGE', canal: 'APPLICATION', lue: false });
    expect(notif.message).not.toContain('passeport'); // pas de contenu du message dans la notification
    expect(t.emails.jobs.some((j) => j.job.destinataire === etudiant.email)).toBe(true);
    expect(t.whatsapp.messages).toEqual([{ destinataire: '+212600000001', texte: notif.message }]);

    t.emails.vider();
    await (await agent(etudiant)).post(messages()).send({ contenu: 'Merci' });
    expect(t.emails.jobs.map((j) => j.job.destinataire)).toEqual([conseiller.email]);
    expect(t.whatsapp.messages).toHaveLength(1); // pas de WhatsApp vers le conseiller
  });

  it('marque comme lus les messages de l’autre partie seulement', async () => {
    const c = await agent(conseiller);
    const e = await agent(etudiant);
    await c.post(messages()).send({ contenu: 'Un' });
    await e.post(messages()).send({ contenu: 'Deux' });
    expect((await e.post(`${messages()}/lus`)).body).toEqual({ marques: 1 });
    const liste = (await e.get(messages())).body as { contenu: string; lu: boolean }[];
    expect(liste.map((m) => [m.contenu, m.lu])).toEqual([
      ['Un', true],
      ['Deux', false],
    ]);
  });
});

describe('notifications', () => {
  it('chacun ne voit, ne lit et ne marque que les siennes', async () => {
    await (await agent(conseiller)).post(messages()).send({ contenu: 'Salut' });
    const e = await agent(etudiant);
    const liste = (await e.get('/api/notifications')).body as { id: string }[];
    expect(liste).toHaveLength(1);
    expect((await (await agent(autreEtudiant)).get('/api/notifications')).body).toEqual([]);
    expect(
      (await (await agent(autreEtudiant)).post(`/api/notifications/${liste[0]!.id}/lue`)).status,
    ).toBe(404);
    expect((await e.get('/api/notifications?nonLues=true')).body).toHaveLength(1);
    expect((await e.post(`/api/notifications/${liste[0]!.id}/lue`)).status).toBe(204);
    expect((await e.get('/api/notifications?nonLues=true')).body).toHaveLength(0);
    expect((await e.post('/api/notifications/pas-un-uuid/lue')).status).toBe(404);
    expect((await request(t.app.getHttpServer()).get('/api/notifications')).status).toBe(401);
  });

  it('tout marquer comme lu', async () => {
    const c = await agent(conseiller);
    await c.post(messages()).send({ contenu: 'Un' });
    await c.post(messages()).send({ contenu: 'Deux' });
    const e = await agent(etudiant);
    expect((await e.post('/api/notifications/lues')).body).toEqual({ marquees: 2 });
  });

  it('une panne de file n’annule pas l’action et ne bloque pas la requête', async () => {
    t.emails.echouer = true;
    const r = await (await agent(conseiller)).post(messages()).send({ contenu: 'Salut' });
    t.emails.echouer = false;
    expect(r.status).toBe(201);
    expect(await t.prisma.message.count()).toBe(1);
  });

  it('n’écrit rien à un compte désactivé', async () => {
    await t.prisma.utilisateur.update({
      where: { id: etudiant.id },
      data: { statutCompte: 'DESACTIVE' },
    });
    await (await agent(conseiller)).post(messages()).send({ contenu: 'Salut' });
    expect(await t.prisma.notification.count({ where: { utilisateurId: etudiant.id } })).toBe(0);
    expect(t.emails.jobs).toHaveLength(0);
  });
});

describe('rendez-vous', () => {
  const demandePublique = (corps: object = {}) =>
    request(t.app.getHttpServer())
      .post('/api/rendez-vous/public')
      .send({
        nom: 'Karim',
        telephone: '+212611223344',
        dateHeure: dansJours(3),
        canal: 'TELEPHONE',
        consentement: true,
        ...corps,
      });

  it('un visiteur sans compte demande un rappel : consentement horodaté, conseiller prévenu', async () => {
    const r = await demandePublique({ email: 'k@example.test' });
    expect(r.status).toBe(201);
    expect(Object.keys(r.body).sort()).toEqual(['dateHeure', 'demande']);
    const rdv = await t.prisma.rendezVous.findFirstOrThrow();
    expect(rdv).toMatchObject({
      nomProspect: 'Karim',
      statut: 'DEMANDE',
      etudiantId: null,
      emailProspect: 'k@example.test',
    });
    expect(rdv.consentement).toBeInstanceOf(Date);
    const notifies = await t.prisma.notification.findMany({ where: { type: 'RENDEZ_VOUS' } });
    expect(notifies.map((n) => n.utilisateurId)).toEqual([rdv.conseillerId]);
  });

  it('sans consentement, avec une date passée ou trop lointaine, ou sans nom : 400', async () => {
    for (const corps of [
      { consentement: false },
      { consentement: undefined },
      { dateHeure: dansJours(-1) },
      { dateHeure: dansJours(400) },
      { nom: '' },
      { canal: 'PIGEON' },
    ]) {
      expect((await demandePublique(corps)).status).toBe(400);
    }
    expect(await t.prisma.rendezVous.count()).toBe(0);
  });

  it('répartit les prospects entre les conseillers les moins chargés', async () => {
    await demandePublique({ dateHeure: dansJours(3, 9) });
    await demandePublique({ dateHeure: dansJours(3, 10) });
    const par = await t.prisma.rendezVous.groupBy({ by: ['conseillerId'], _count: { _all: true } });
    expect(par.map((p) => p._count._all)).toEqual([1, 1]);
  });

  it('limite le formulaire public par IP (429)', async () => {
    for (let i = 0; i < 5; i++)
      expect((await demandePublique({ dateHeure: dansJours(3, 8 + i) })).status).toBe(201);
    expect((await demandePublique({ dateHeure: dansJours(4) })).status).toBe(429);
  });

  it('refuse deux rendez-vous au même créneau chez un même conseiller', async () => {
    await t.prisma.utilisateur.update({
      where: { id: autreConseiller.id },
      data: { statutCompte: 'DESACTIVE' },
    });
    await t.prisma.utilisateur.update({
      where: { id: admin.id },
      data: { statutCompte: 'DESACTIVE' },
    });
    expect((await demandePublique()).status).toBe(201);
    expect((await demandePublique()).status).toBe(409);
  });

  it('un étudiant demande avec son conseiller ; seul lui, son conseiller et l’admin le voient', async () => {
    const e = await agent(etudiant);
    const r = await e.post('/api/rendez-vous').send({ dateHeure: dansJours(5), canal: 'VISIO' });
    expect(r.status).toBe(201);
    expect(r.body.conseillerId).toBe(conseiller.id);
    expect((await e.get('/api/rendez-vous')).body).toHaveLength(1);
    expect((await (await agent(conseiller)).get('/api/rendez-vous')).body).toHaveLength(1);
    expect((await (await agent(admin)).get('/api/rendez-vous')).body).toHaveLength(1);
    expect((await (await agent(autreEtudiant)).get('/api/rendez-vous')).body).toHaveLength(0);
    expect((await (await agent(autreConseiller)).get('/api/rendez-vous')).body).toHaveLength(0);
    expect(
      (
        await (
          await agent(conseiller)
        )
          .post('/api/rendez-vous')
          .send({ dateHeure: dansJours(5), canal: 'VISIO' })
      ).status,
    ).toBe(403);
  });

  it('cycle : confirmation par le conseiller (étudiant prévenu), puis honoré ; transitions interdites en 422', async () => {
    const e = await agent(etudiant);
    const { id } = (
      await e.post('/api/rendez-vous').send({ dateHeure: dansJours(5), canal: 'AGENCE' })
    ).body;
    const c = await agent(conseiller);
    t.emails.vider();
    expect((await c.patch(`/api/rendez-vous/${id}`).send({ statut: 'HONORE' })).status).toBe(422);
    expect((await c.patch(`/api/rendez-vous/${id}`).send({ statut: 'CONFIRME' })).body.statut).toBe(
      'CONFIRME',
    );
    expect(t.emails.jobs.map((j) => j.job.destinataire)).toEqual([etudiant.email]);
    expect((await c.patch(`/api/rendez-vous/${id}`).send({ statut: 'HONORE' })).body.statut).toBe(
      'HONORE',
    );
    expect((await c.patch(`/api/rendez-vous/${id}`).send({ statut: 'ANNULE' })).status).toBe(422);
    expect((await c.patch(`/api/rendez-vous/${id}`).send({ statut: 'DEMANDE' })).status).toBe(400);
    expect(
      (await c.patch(`/api/rendez-vous/${randomUUID()}`).send({ statut: 'CONFIRME' })).status,
    ).toBe(404);
  });

  it('l’étudiant peut seulement annuler le sien ; un autre conseiller ou étudiant est refusé', async () => {
    const e = await agent(etudiant);
    const { id } = (
      await e.post('/api/rendez-vous').send({ dateHeure: dansJours(5), canal: 'AGENCE' })
    ).body;
    expect((await e.patch(`/api/rendez-vous/${id}`).send({ statut: 'CONFIRME' })).status).toBe(403);
    for (const intrus of [autreEtudiant, autreConseiller]) {
      expect(
        (await (await agent(intrus)).patch(`/api/rendez-vous/${id}`).send({ statut: 'ANNULE' }))
          .status,
      ).toBe(403);
    }
    t.emails.vider();
    expect((await e.patch(`/api/rendez-vous/${id}`).send({ statut: 'ANNULE' })).body.statut).toBe(
      'ANNULE',
    );
    expect(t.emails.jobs.map((j) => j.job.destinataire)).toEqual([conseiller.email]);
  });

  it('deux demandes au même créneau chez le même conseiller : 409', async () => {
    const e = await agent(etudiant);
    const e2 = await agent(autreEtudiant);
    await t.prisma.dossier.create({
      data: { reference: 'X-1', etudiantId: autreEtudiant.id, conseillerId: conseiller.id },
    });
    const date = dansJours(6);
    const a = (await e.post('/api/rendez-vous').send({ dateHeure: date, canal: 'AGENCE' })).body.id;
    // Le second est refusé dès la demande : le créneau est déjà pris.
    expect(
      (await e2.post('/api/rendez-vous').send({ dateHeure: date, canal: 'AGENCE' })).status,
    ).toBe(409);
    expect(
      (await (await agent(conseiller)).patch(`/api/rendez-vous/${a}`).send({ statut: 'CONFIRME' }))
        .status,
    ).toBe(200);
  });
});

describe('tâches', () => {
  const tache = (id = dossier.id) => `/api/dossiers/${id}/taches`;

  it('le conseiller crée, liste, termine et supprime ses tâches', async () => {
    const c = await agent(conseiller);
    const cree = await c
      .post(tache())
      .send({ titre: 'Relancer le consulat', echeance: '2026-12-20' });
    expect(cree.status).toBe(201);
    expect(cree.body).toMatchObject({
      titre: 'Relancer le consulat',
      terminee: false,
      conseillerId: conseiller.id,
    });
    expect((await c.get('/api/taches')).body).toHaveLength(1);
    expect(
      (await c.patch(`/api/taches/${cree.body.id}`).send({ terminee: true })).body.terminee,
    ).toBe(true);
    expect((await c.get('/api/taches')).body).toHaveLength(0);
    expect((await c.get('/api/taches?terminees=true')).body).toHaveLength(1);
    expect((await c.get(tache())).body).toHaveLength(1);
    expect((await c.delete(`/api/taches/${cree.body.id}`)).status).toBe(204);
    expect((await c.delete(`/api/taches/${cree.body.id}`)).status).toBe(404);
  });

  it('refus : étudiant, conseiller non assigné au dossier, tâche d’un autre conseiller', async () => {
    const c = await agent(conseiller);
    const { id } = (await c.post(tache()).send({ titre: 'A' })).body;
    expect((await (await agent(etudiant)).get('/api/taches')).status).toBe(403);
    const x = await agent(autreConseiller);
    expect((await x.post(tache()).send({ titre: 'B' })).status).toBe(403);
    expect((await x.get(tache())).status).toBe(403);
    expect((await x.patch(`/api/taches/${id}`).send({ terminee: true })).status).toBe(403);
    expect((await x.delete(`/api/taches/${id}`)).status).toBe(403);
    expect((await x.get('/api/taches')).body).toHaveLength(0);
    const a = await agent(admin);
    expect((await a.get('/api/taches')).body).toHaveLength(1);
    expect((await a.patch(`/api/taches/${id}`).send({ titre: 'A2' })).status).toBe(200);
    expect((await c.post(tache()).send({ titre: '' })).status).toBe(400);
    expect((await c.post(tache()).send({ titre: 'ok', echeance: 'demain' })).status).toBe(400);
  });
});

describe('jobs en échec', () => {
  it('réservés à l’administrateur : liste et relance', async () => {
    t.supervision.echecs = [
      { file: 'emails', id: '7', nom: 'x', tentatives: 5, raison: 'SMTP refusé', date: null },
    ];
    for (const c of [etudiant, conseiller]) {
      const x = await agent(c);
      expect((await x.get('/api/admin/jobs-en-echec')).status).toBe(403);
      expect((await x.post('/api/admin/jobs-en-echec/emails/7/relance')).status).toBe(403);
    }
    const a = await agent(admin);
    expect((await a.get('/api/admin/jobs-en-echec')).body).toHaveLength(1);
    expect((await a.post('/api/admin/jobs-en-echec/emails/7/relance')).status).toBe(202);
    expect(t.supervision.relances).toEqual(['emails/7']);
  });
});
