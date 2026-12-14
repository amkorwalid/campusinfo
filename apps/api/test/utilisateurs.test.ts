// Comptes conseiller et administrateur : créés par l'administrateur uniquement.
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type AppTest, demarrerAppTest, viderBase } from './app-test.ts';
import { creerUtilisateur, seConnecter } from './fixtures.ts';

let t: AppTest;

beforeAll(async () => {
  t = await demarrerAppTest();
});
afterAll(() => t.app.close());
beforeEach(async () => {
  await viderBase(t.prisma);
  t.emails.vider();
  t.compteurs.vider();
});

const nouveauConseiller = {
  prenom: 'Karim',
  nom: 'Conseiller',
  email: 'karim@example.test',
  role: 'CONSEILLER',
  specialite: 'Europe',
};

describe('POST /api/utilisateurs', () => {
  it('étudiant : 403', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const reponse = await (
      await seConnecter(t.app, etudiant.email)
    )
      .post('/api/utilisateurs')
      .send(nouveauConseiller);
    expect(reponse.status).toBe(403);
    expect(await t.prisma.utilisateur.count({ where: { email: nouveauConseiller.email } })).toBe(0);
  });

  it('conseiller : 403, y compris pour créer un administrateur', async () => {
    const conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
    const agent = await seConnecter(t.app, conseiller.email);
    expect((await agent.post('/api/utilisateurs').send(nouveauConseiller)).status).toBe(403);
    expect(
      (await agent.post('/api/utilisateurs').send({ ...nouveauConseiller, role: 'ADMINISTRATEUR' }))
        .status,
    ).toBe(403);
  });

  it('sans session : 401', async () => {
    const reponse = await request(t.app.getHttpServer())
      .post('/api/utilisateurs')
      .send(nouveauConseiller);
    expect(reponse.status).toBe(401);
  });

  it('administrateur : crée le compte INACTIF, l’invitation et la trace d’audit', async () => {
    const admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
    const reponse = await (
      await seConnecter(t.app, admin.email)
    )
      .post('/api/utilisateurs')
      .send(nouveauConseiller);
    expect(reponse.status).toBe(201);
    expect(reponse.body).toMatchObject({ role: 'CONSEILLER', statutCompte: 'INACTIF' });
    expect(reponse.body).not.toHaveProperty('motDePasseHash');

    const cree = await t.prisma.utilisateur.findUniqueOrThrow({
      where: { email: 'karim@example.test' },
      include: { conseiller: true },
    });
    expect(cree.conseiller).toMatchObject({ specialite: 'Europe' });
    expect(
      await t.prisma.journalAudit.findFirst({
        where: { action: 'UTILISATEUR_CREE', entiteId: cree.id, acteurId: admin.id },
      }),
    ).not.toBeNull();
    expect(t.emails.jobs).toEqual([
      expect.objectContaining({ nom: 'invitation', contientJeton: true }),
    ]);

    // Personne ne connaît son mot de passe tant qu'il n'a pas suivi l'invitation
    const connexion = await request(t.app.getHttpServer())
      .post('/api/auth/connexion')
      .send({ email: 'karim@example.test', motDePasse: '' });
    expect(connexion.status).toBe(400);
  });

  it('l’invitation fait choisir le mot de passe et active le compte', async () => {
    const admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
    await (
      await seConnecter(t.app, admin.email)
    )
      .post('/api/utilisateurs')
      .send({ ...nouveauConseiller, role: 'ADMINISTRATEUR' })
      .expect(201);
    expect(t.emails.jobs[0]!.job.texte).toContain('/reinitialisation#jeton=');

    const motDePasse = 'mot-de-passe-choisi-par-karim';
    const reponse = await request(t.app.getHttpServer())
      .post('/api/auth/mot-de-passe/reinitialiser')
      .send({ jeton: t.emails.dernierJeton('karim@example.test'), motDePasse });
    expect(reponse.status).toBe(200);
    expect(reponse.body.utilisateur.role).toBe('ADMINISTRATEUR');

    const connexion = await request(t.app.getHttpServer())
      .post('/api/auth/connexion')
      .send({ email: 'karim@example.test', motDePasse });
    expect(connexion.status).toBe(200);
  });

  it('email déjà utilisé : 409 ; rôle ETUDIANT refusé : 400', async () => {
    const admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
    const agent = await seConnecter(t.app, admin.email);
    expect(
      (await agent.post('/api/utilisateurs').send({ ...nouveauConseiller, email: admin.email }))
        .status,
    ).toBe(409);
    const etudiant = await agent
      .post('/api/utilisateurs')
      .send({ ...nouveauConseiller, role: 'ETUDIANT' });
    expect(etudiant.status).toBe(400);
    expect(etudiant.body.champs).toEqual(['role']);
  });
});

describe('GET /api/utilisateurs et PATCH /api/utilisateurs/:id', () => {
  it('réservés à l’administrateur : étudiant et conseiller reçoivent 403, sans session 401', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
    for (const compte of [etudiant, conseiller]) {
      const agent = await seConnecter(t.app, compte.email);
      expect((await agent.get('/api/utilisateurs')).status).toBe(403);
      expect(
        (await agent.patch(`/api/utilisateurs/${etudiant.id}`).send({ statutCompte: 'DESACTIVE' }))
          .status,
      ).toBe(403);
    }
    expect((await request(t.app.getHttpServer()).get('/api/utilisateurs')).status).toBe(401);
  });

  it('liste filtrée par rôle ou recherche, sans hash de mot de passe', async () => {
    const admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
    const conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
    await creerUtilisateur(t.prisma, 'ETUDIANT');
    const agent = await seConnecter(t.app, admin.email);
    expect((await agent.get('/api/utilisateurs')).body).toHaveLength(3);
    const filtre = await agent.get('/api/utilisateurs?role=CONSEILLER');
    expect(filtre.body.map((u: { id: string }) => u.id)).toEqual([conseiller.id]);
    expect(JSON.stringify(filtre.body)).not.toContain('motDePasse');
    expect(
      (await agent.get(`/api/utilisateurs?recherche=${conseiller.email.slice(0, 10)}`)).body,
    ).toHaveLength(1);
    expect((await agent.get('/api/utilisateurs?role=PIRATE')).status).toBe(400);
  });

  it('désactive un compte : sessions révoquées, connexion refusée, trace d’audit ; réactivation possible', async () => {
    const admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const sessionEtudiant = await seConnecter(t.app, etudiant.email);
    const agent = await seConnecter(t.app, admin.email);

    const r = await agent
      .patch(`/api/utilisateurs/${etudiant.id}`)
      .send({ statutCompte: 'DESACTIVE' });
    expect(r.status).toBe(200);
    expect(r.body.statutCompte).toBe('DESACTIVE');
    expect(
      await t.prisma.sessionUtilisateur.count({
        where: { utilisateurId: etudiant.id, dateRevocation: null },
      }),
    ).toBe(0);
    expect((await sessionEtudiant.post('/api/auth/rafraichir')).status).toBe(401);
    expect(
      (
        await request(t.app.getHttpServer())
          .post('/api/auth/connexion')
          .send({ email: etudiant.email, motDePasse: 'mot-de-passe-de-test-solide' })
      ).status,
    ).toBe(403);
    expect(
      await t.prisma.journalAudit.count({
        where: { action: 'UTILISATEUR_DESACTIVE', entiteId: etudiant.id, acteurId: admin.id },
      }),
    ).toBe(1);

    expect(
      (await agent.patch(`/api/utilisateurs/${etudiant.id}`).send({ statutCompte: 'ACTIF' })).body
        .statutCompte,
    ).toBe('ACTIF');
    expect(await t.prisma.journalAudit.count({ where: { action: 'UTILISATEUR_REACTIVE' } })).toBe(
      1,
    );
  });

  it('refus : se désactiver soi-même (422), compte inconnu (404), compte jamais activé (422), statut invalide (400)', async () => {
    const admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
    const inactif = await creerUtilisateur(t.prisma, 'CONSEILLER', 'INACTIF');
    const agent = await seConnecter(t.app, admin.email);
    expect(
      (await agent.patch(`/api/utilisateurs/${admin.id}`).send({ statutCompte: 'DESACTIVE' }))
        .status,
    ).toBe(422);
    expect(
      (
        await agent
          .patch('/api/utilisateurs/00000000-0000-7000-8000-000000000000')
          .send({ statutCompte: 'ACTIF' })
      ).status,
    ).toBe(404);
    expect(
      (await agent.patch(`/api/utilisateurs/${inactif.id}`).send({ statutCompte: 'ACTIF' })).status,
    ).toBe(422);
    expect(
      (await agent.patch(`/api/utilisateurs/${admin.id}`).send({ statutCompte: 'INACTIF' })).status,
    ).toBe(400);
  });
});
