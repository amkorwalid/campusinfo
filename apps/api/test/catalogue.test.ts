// Phase 3 : catalogue (pays, universités, programmes, documents requis). Lecture publique, écriture administrateur.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type AppTest, demarrerAppTest, viderBase } from './app-test.ts';
import { creerUtilisateur, seConnecter } from './fixtures.ts';

let t: AppTest;
beforeAll(async () => {
  t = await demarrerAppTest();
});
afterAll(() => t.app.close());

let admin: { email: string };
let conseiller: { email: string };
let etudiant: { email: string };

beforeEach(async () => {
  await viderBase(t.prisma);
  t.compteurs.vider();
  admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
  conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
  etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
});

const anonyme = () => request(t.app.getHttpServer());

describe('écriture réservée à l’administrateur', () => {
  const ecritures = [
    ['post', '/api/catalogue/pays', { code: 'FR', nom: 'France' }],
    ['patch', `/api/catalogue/pays/${randomUUID()}`, { nom: 'X' }],
    ['delete', `/api/catalogue/pays/${randomUUID()}`, undefined],
    ['post', '/api/catalogue/universites', { nom: 'U', ville: 'V', paysId: randomUUID() }],
    ['patch', `/api/catalogue/universites/${randomUUID()}`, { nom: 'X' }],
    ['delete', `/api/catalogue/universites/${randomUUID()}`, undefined],
    [
      'post',
      '/api/catalogue/programmes',
      { intitule: 'P', niveau: 'Master', universiteId: randomUUID() },
    ],
    ['patch', `/api/catalogue/programmes/${randomUUID()}`, { niveau: 'X' }],
    ['delete', `/api/catalogue/programmes/${randomUUID()}`, undefined],
    ['post', `/api/catalogue/pays/${randomUUID()}/documents-requis`, { type: 'PASSEPORT' }],
    ['patch', `/api/catalogue/documents-requis/${randomUUID()}`, { obligatoire: false }],
    ['delete', `/api/catalogue/documents-requis/${randomUUID()}`, undefined],
  ] as const;

  it.each(ecritures)(
    '%s %s : 401 sans session, 403 conseiller et étudiant',
    async (methode, url, corps) => {
      expect((await anonyme()[methode](url).send(corps)).status).toBe(401);
      for (const compte of [conseiller, etudiant]) {
        const agent = await seConnecter(t.app, compte.email);
        expect((await agent[methode](url).send(corps)).status).toBe(403);
      }
    },
  );
});

describe('administrateur : gestion du catalogue', () => {
  it('crée, modifie et supprime pays, université, programme et document requis', async () => {
    const agent = await seConnecter(t.app, admin.email);

    const pays = (await agent.post('/api/catalogue/pays').send({ code: 'fr', nom: 'France' })).body;
    expect(pays).toMatchObject({ code: 'FR', nom: 'France' });
    const renomme = await agent.patch(`/api/catalogue/pays/${pays.id}`).send({ nom: 'République' });
    expect(renomme.body.nom).toBe('République');

    const univ = (
      await agent
        .post('/api/catalogue/universites')
        .send({ nom: 'Université de Lyon', ville: 'Lyon', paysId: pays.id })
    ).body;
    const programme = (
      await agent.post('/api/catalogue/programmes').send({
        intitule: 'Master Informatique',
        niveau: 'Master',
        frais: 243.5,
        dateLimiteCandidature: '2027-03-15',
        universiteId: univ.id,
      })
    ).body;
    expect(programme).toMatchObject({
      intitule: 'Master Informatique',
      dateLimiteCandidature: '2027-03-15T00:00:00.000Z',
    });

    const requis = await agent
      .post(`/api/catalogue/pays/${pays.id}/documents-requis`)
      .send({ type: 'RELEVE_BANCAIRE', validiteJours: 90 });
    expect(requis.status).toBe(201);
    expect(requis.body).toMatchObject({ obligatoire: true, validiteJours: 90 });
    const facultatif = await agent
      .patch(`/api/catalogue/documents-requis/${requis.body.id}`)
      .send({ obligatoire: false });
    expect(facultatif.body.obligatoire).toBe(false);

    for (const [chemin, id] of [
      ['documents-requis', requis.body.id],
      ['programmes', programme.id],
      ['universites', univ.id],
      ['pays', pays.id],
    ] as const) {
      expect((await agent.delete(`/api/catalogue/${chemin}/${id}`)).status).toBe(204);
    }
    expect(await t.prisma.pays.count()).toBe(0);
  });

  it('refuse les données invalides (400, champs nommés) et les doublons (409)', async () => {
    const agent = await seConnecter(t.app, admin.email);
    const invalide = await agent.post('/api/catalogue/pays').send({ code: 'FRA', nom: '' });
    expect(invalide.status).toBe(400);
    expect(invalide.body.champs.sort()).toEqual(['code', 'nom']);

    await agent.post('/api/catalogue/pays').send({ code: 'FR', nom: 'France' });
    const doublon = await agent.post('/api/catalogue/pays').send({ code: 'FR', nom: 'Autre' });
    expect(doublon.status).toBe(409);

    const pays = (await t.prisma.pays.findFirstOrThrow()).id;
    const requis = `/api/catalogue/pays/${pays}/documents-requis`;
    await agent.post(requis).send({ type: 'PASSEPORT' });
    expect((await agent.post(requis).send({ type: 'PASSEPORT' })).status).toBe(409);
    expect((await agent.post(requis).send({ type: 'NIMPORTE' })).status).toBe(400);
  });

  it('référence inconnue : 422 ; ressource inconnue : 404 ; suppression d’un pays utilisé : 409', async () => {
    const agent = await seConnecter(t.app, admin.email);
    const inconnue = await agent
      .post('/api/catalogue/universites')
      .send({ nom: 'U', ville: 'V', paysId: randomUUID() });
    expect(inconnue.status).toBe(422);
    const absent = await agent.patch(`/api/catalogue/pays/${randomUUID()}`).send({ nom: 'X' });
    expect(absent.status).toBe(404);
    expect((await agent.delete('/api/catalogue/pays/pas-un-uuid')).status).toBe(404);

    const pays = (await agent.post('/api/catalogue/pays').send({ code: 'CA', nom: 'Canada' })).body;
    await agent.post('/api/catalogue/universites').send({ nom: 'U', ville: 'V', paysId: pays.id });
    expect((await agent.delete(`/api/catalogue/pays/${pays.id}`)).status).toBe(409);
  });
});

describe('lecture publique', () => {
  it('pays, universités avec programmes, documents requis et filtre de programmes, sans session', async () => {
    const fr = await t.prisma.pays.create({ data: { code: 'FR', nom: 'France' } });
    const ca = await t.prisma.pays.create({ data: { code: 'CA', nom: 'Canada' } });
    const lyon = await t.prisma.universite.create({
      data: { nom: 'Lyon 1', ville: 'Lyon', paysId: fr.id },
    });
    const mtl = await t.prisma.universite.create({
      data: { nom: 'McGill', ville: 'Montréal', paysId: ca.id },
    });
    await t.prisma.programme.createMany({
      data: [
        { intitule: 'Licence Maths', niveau: 'Licence', universiteId: lyon.id },
        { intitule: 'Master IA', niveau: 'Master', universiteId: lyon.id },
        { intitule: 'MBA', niveau: 'Master', universiteId: mtl.id },
      ],
    });
    await t.prisma.documentRequis.create({ data: { paysId: fr.id, type: 'PASSEPORT' } });

    const pays = (await anonyme().get('/api/catalogue/pays')).body as { code: string }[];
    expect(pays.map((p) => p.code)).toEqual(['CA', 'FR']);
    const universites = (await anonyme().get(`/api/catalogue/pays/${fr.id}/universites`)).body;
    expect(universites).toHaveLength(1);
    expect(universites[0].programmes.map((p: { intitule: string }) => p.intitule)).toEqual([
      'Licence Maths',
      'Master IA',
    ]);

    expect((await anonyme().get('/api/catalogue/programmes')).body).toHaveLength(3);
    const master = (await anonyme().get(`/api/catalogue/programmes?paysId=${fr.id}&niveau=Master`))
      .body;
    expect(master.map((p: { intitule: string }) => p.intitule)).toEqual(['Master IA']);
    expect(master[0].universite.pays.code).toBe('FR');

    const requis = await anonyme().get(`/api/catalogue/pays/${fr.id}/documents-requis`);
    expect(requis.body).toHaveLength(1);
    expect((await anonyme().get(`/api/catalogue/pays/${randomUUID()}/universites`)).status).toBe(
      404,
    );
    expect((await anonyme().get('/api/catalogue/programmes?paysId=x')).status).toBe(400);
  });
});
