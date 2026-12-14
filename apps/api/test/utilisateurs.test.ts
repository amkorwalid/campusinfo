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
