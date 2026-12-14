// Phase 8 : contenu du site public géré par l'administrateur, témoignages avec accord.
import { CONTENU_SITE_PAR_DEFAUT } from '@campusinfo/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type AppTest, demarrerAppTest, viderBase } from './app-test.ts';
import { creerUtilisateur, seConnecter } from './fixtures.ts';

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

beforeEach(async () => {
  await viderBase(t.prisma);
  admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
  conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
  etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
});

const agent = (c: Compte) => seConnecter(t.app, c.email);
const anonyme = () => request(t.app.getHttpServer());
const temoignage = { nom: 'Salma B.', destination: 'France', texte: 'Un accompagnement sérieux.' };

describe('contenu du site', () => {
  it('lecture publique : textes par défaut, aucun chiffre tant que l’agence n’en a pas saisi', async () => {
    const r = await anonyme().get('/api/site/contenu');
    expect(r.status).toBe(200);
    expect(r.body).toEqual(CONTENU_SITE_PAR_DEFAUT);
    expect(r.body['chiffres.accompagnes']).toBe('');
  });

  it('l’administrateur modifie des textes ; la lecture publique les reflète ; l’action est tracée', async () => {
    const a = await agent(admin);
    const r = await a.put('/api/site/contenu').send({
      valeurs: { 'accueil.titre': '  Nouveau titre ', 'contact.telephone': '+212 5 22 00 00 00' },
    });
    expect(r.status).toBe(200);
    const publique = (await anonyme().get('/api/site/contenu')).body;
    expect(publique['accueil.titre']).toBe('Nouveau titre');
    expect(publique['contact.telephone']).toBe('+212 5 22 00 00 00');
    expect(publique['accueil.sousTitre']).toBe(CONTENU_SITE_PAR_DEFAUT['accueil.sousTitre']);
    expect(
      await t.prisma.journalAudit.count({
        where: { action: 'SITE_CONTENU_MODIFIE', acteurId: admin.id },
      }),
    ).toBe(1);
  });

  it('refuse une clé inconnue, un texte trop long ou un corps vide (400) ; conseiller et étudiant : 403 ; anonyme : 401', async () => {
    const a = await agent(admin);
    for (const valeurs of [{ 'cle.inconnue': 'x' }, { 'accueil.titre': 'x'.repeat(2001) }, {}]) {
      expect((await a.put('/api/site/contenu').send({ valeurs })).status).toBe(400);
    }
    for (const c of [conseiller, etudiant]) {
      expect(
        (
          await (
            await agent(c)
          )
            .put('/api/site/contenu')
            .send({ valeurs: { 'accueil.titre': 'x' } })
        ).status,
      ).toBe(403);
    }
    expect(
      (
        await anonyme()
          .put('/api/site/contenu')
          .send({ valeurs: { 'accueil.titre': 'x' } })
      ).status,
    ).toBe(401);
    expect((await anonyme().get('/api/site/contenu')).body['accueil.titre']).toBe(
      CONTENU_SITE_PAR_DEFAUT['accueil.titre'],
    );
  });
});

describe('témoignages', () => {
  it('publication impossible sans accord (422) ; avec accord, visible publiquement sans la date d’accord', async () => {
    const a = await agent(admin);
    expect(
      (await a.post('/api/site/admin/temoignages').send({ ...temoignage, publie: true })).status,
    ).toBe(422);
    const brouillon = await a.post('/api/site/admin/temoignages').send(temoignage);
    expect(brouillon.status).toBe(201);
    expect(brouillon.body.publie).toBe(false);
    expect((await anonyme().get('/api/site/temoignages')).body).toEqual([]);

    expect(
      (await a.patch(`/api/site/admin/temoignages/${brouillon.body.id}`).send({ publie: true }))
        .status,
    ).toBe(422);
    const publie = await a
      .patch(`/api/site/admin/temoignages/${brouillon.body.id}`)
      .send({ accord: '2026-12-01', publie: true });
    expect(publie.status).toBe(200);
    const publics = (await anonyme().get('/api/site/temoignages')).body;
    expect(publics).toEqual([
      {
        id: brouillon.body.id,
        nom: 'Salma B.',
        destination: 'France',
        texte: 'Un accompagnement sérieux.',
      },
    ]);
    expect(JSON.stringify(publics)).not.toContain('accord');
  });

  it('retirer l’accord d’un témoignage publié est refusé (422) tant qu’il est publié', async () => {
    const a = await agent(admin);
    const { body } = await a
      .post('/api/site/admin/temoignages')
      .send({ ...temoignage, accord: '2026-12-01', publie: true });
    expect(
      (await a.patch(`/api/site/admin/temoignages/${body.id}`).send({ accord: null })).status,
    ).toBe(422);
    expect(
      (
        await a
          .patch(`/api/site/admin/temoignages/${body.id}`)
          .send({ accord: null, publie: false })
      ).status,
    ).toBe(200);
    expect((await anonyme().get('/api/site/temoignages')).body).toEqual([]);
  });

  it('la base refuse aussi un témoignage publié sans accord (contrainte CHECK)', async () => {
    await expect(
      t.prisma.temoignage.create({ data: { nom: 'X', texte: 'Y', publie: true } }),
    ).rejects.toThrow();
  });

  it('suppression, 404, liste complète réservée à l’administrateur', async () => {
    const a = await agent(admin);
    const { body } = await a.post('/api/site/admin/temoignages').send(temoignage);
    expect((await a.get('/api/site/admin/temoignages')).body).toHaveLength(1);
    for (const c of [conseiller, etudiant]) {
      const x = await agent(c);
      expect((await x.get('/api/site/admin/temoignages')).status).toBe(403);
      expect((await x.post('/api/site/admin/temoignages').send(temoignage)).status).toBe(403);
      expect(
        (await x.patch(`/api/site/admin/temoignages/${body.id}`).send({ nom: 'Z' })).status,
      ).toBe(403);
      expect((await x.delete(`/api/site/admin/temoignages/${body.id}`)).status).toBe(403);
    }
    expect((await anonyme().get('/api/site/admin/temoignages')).status).toBe(401);
    expect((await a.delete(`/api/site/admin/temoignages/${body.id}`)).status).toBe(204);
    expect((await a.delete(`/api/site/admin/temoignages/${body.id}`)).status).toBe(404);
    expect(
      (
        await a
          .patch('/api/site/admin/temoignages/00000000-0000-7000-8000-000000000000')
          .send({ nom: 'Z' })
      ).status,
    ).toBe(404);
    expect((await a.post('/api/site/admin/temoignages').send({ nom: '', texte: '' })).status).toBe(
      400,
    );
  });
});
