// Inscription, activation, connexion, sessions et mot de passe oublié (séquence 6 de docs/uml).
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { empreinte } from '../src/auth/jetons.ts';
import { type AppTest, demarrerAppTest, viderBase } from './app-test.ts';
import { creerUtilisateur, lireCookie, MOT_DE_PASSE, seConnecter } from './fixtures.ts';

let t: AppTest;
const http = () => request(t.app.getHttpServer());

beforeAll(async () => {
  t = await demarrerAppTest();
});
afterAll(() => t.app.close());
beforeEach(async () => {
  await viderBase(t.prisma);
  t.emails.vider();
  t.compteurs.vider();
});

const inscription = (surcharge: Record<string, unknown> = {}) => ({
  prenom: 'Amina',
  nom: 'Test',
  email: 'amina@example.test',
  telephone: '+212600000000',
  motDePasse: MOT_DE_PASSE,
  consentement: true,
  ...surcharge,
});

const inscrireEtActiver = async (email = 'amina@example.test') => {
  await http().post('/api/auth/inscription').send(inscription({ email })).expect(201);
  const agent = request.agent(t.app.getHttpServer());
  await agent
    .post('/api/auth/activation')
    .send({ jeton: t.emails.dernierJeton(email) })
    .expect(200);
  return agent;
};

describe('POST /api/auth/inscription', () => {
  it('crée Utilisateur INACTIF, Etudiant, Dossier PROSPECT et historique, puis place l’email', async () => {
    const avant = new Date();
    const reponse = await http()
      .post('/api/auth/inscription')
      .send(inscription({ email: '  Amina@Example.TEST ' }));
    expect(reponse.status).toBe(201);

    const utilisateur = await t.prisma.utilisateur.findUniqueOrThrow({
      where: { email: 'amina@example.test' }, // normalisé
      include: {
        etudiant: { include: { dossiers: { include: { historiquesStatut: true } } } },
        jetons: true,
      },
    });
    expect(utilisateur).toMatchObject({ role: 'ETUDIANT', statutCompte: 'INACTIF' });
    expect(utilisateur.motDePasseHash).toMatch(/^\$argon2id\$/);
    expect(utilisateur.etudiant!.consentementDonnees.getTime()).toBeGreaterThanOrEqual(
      avant.getTime() - 1000,
    );
    const [dossier] = utilisateur.etudiant!.dossiers;
    expect(dossier).toMatchObject({ statut: 'PROSPECT', conseillerId: null });
    expect(dossier!.reference).toMatch(/^CI-\d{4}-0001$/);
    expect(dossier!.historiquesStatut).toEqual([
      expect.objectContaining({ ancien: null, nouveau: 'PROSPECT', auteurId: utilisateur.id }),
    ]);

    // Un job, avec un lien dont le jeton n'est stocké qu'en empreinte, valable 24 h
    expect(t.emails.jobs).toHaveLength(1);
    expect(t.emails.jobs[0]).toMatchObject({ nom: 'activation', contientJeton: true });
    expect(t.emails.jobs[0]!.job.texte).toContain('http://localhost:3000/activation#jeton=');
    const jeton = t.emails.dernierJeton('amina@example.test');
    const [ligne] = utilisateur.jetons;
    expect(ligne).toMatchObject({ type: 'ACTIVATION', empreinte: empreinte(jeton) });
    const validiteH = (ligne!.dateExpiration.getTime() - ligne!.dateCreation.getTime()) / 3.6e6;
    expect(validiteH).toBeCloseTo(24, 1);
  });

  it('répond 409 si l’email existe déjà, quelle que soit la casse', async () => {
    await http().post('/api/auth/inscription').send(inscription()).expect(201);
    const reponse = await http()
      .post('/api/auth/inscription')
      .send(inscription({ email: 'AMINA@example.test' }));
    expect(reponse.status).toBe(409);
    expect(reponse.body.code).toBe('EMAIL_DEJA_UTILISE');
    expect(await t.prisma.utilisateur.count()).toBe(1);
  });

  it('exige le consentement et un mot de passe de 12 caractères (400, sans rien créer)', async () => {
    const sansConsentement = await http()
      .post('/api/auth/inscription')
      .send(inscription({ consentement: false }));
    expect(sansConsentement.status).toBe(400);
    expect(sansConsentement.body.champs).toEqual(['consentement']);

    const court = await http()
      .post('/api/auth/inscription')
      .send(inscription({ motDePasse: 'court' }));
    expect(court.status).toBe(400);
    expect(JSON.stringify(court.body)).not.toContain('court"');
    expect(await t.prisma.utilisateur.count()).toBe(0);
  });

  it('numérote les dossiers à la suite', async () => {
    await http().post('/api/auth/inscription').send(inscription()).expect(201);
    await http()
      .post('/api/auth/inscription')
      .send(inscription({ email: 'deux@example.test' }))
      .expect(201);
    const references = (await t.prisma.dossier.findMany({ orderBy: { reference: 'asc' } })).map(
      (d) => d.reference.slice(-4),
    );
    expect(references).toEqual(['0001', '0002']);
  });

  it('limite les inscriptions par IP (429 + Retry-After)', async () => {
    for (let i = 0; i < 10; i++) {
      await http()
        .post('/api/auth/inscription')
        .send(inscription({ email: `e${i}@example.test` }))
        .expect(201);
    }
    const reponse = await http()
      .post('/api/auth/inscription')
      .send(inscription({ email: 'e10@example.test' }));
    expect(reponse.status).toBe(429);
    expect(reponse.body.code).toBe('TROP_DE_TENTATIVES');
    expect(Number(reponse.headers['retry-after'])).toBeGreaterThan(0);
  });
});

describe('POST /api/auth/activation', () => {
  it('refuse la connexion tant que le compte n’est pas activé', async () => {
    await http().post('/api/auth/inscription').send(inscription()).expect(201);
    const reponse = await http()
      .post('/api/auth/connexion')
      .send({ email: 'amina@example.test', motDePasse: MOT_DE_PASSE });
    expect(reponse.status).toBe(403);
    expect(reponse.body.code).toBe('COMPTE_INACTIF');
  });

  it('active le compte, ouvre la session (cookies httpOnly) et consomme le jeton', async () => {
    await http().post('/api/auth/inscription').send(inscription()).expect(201);
    const jeton = t.emails.dernierJeton('amina@example.test');

    const reponse = await http().post('/api/auth/activation').send({ jeton });
    expect(reponse.status).toBe(200);
    expect(reponse.body.utilisateur).toMatchObject({ prenom: 'Amina', role: 'ETUDIANT' });
    const cookies = (reponse.headers['set-cookie'] as unknown as string[]).join('\n');
    expect(cookies).toMatch(/ci_acces=[^;]+;.*Path=\/api;.*HttpOnly;.*SameSite=Strict/);
    expect(cookies).toMatch(/ci_rafraichissement=[^;]+;.*Path=\/api\/auth;.*HttpOnly/);
    expect(
      (await t.prisma.utilisateur.findUniqueOrThrow({ where: { email: 'amina@example.test' } }))
        .statutCompte,
    ).toBe('ACTIF');

    // Usage unique
    const rejeu = await http().post('/api/auth/activation').send({ jeton });
    expect(rejeu.status).toBe(410);
    expect(rejeu.body.code).toBe('JETON_INVALIDE');
  });

  it('répond 410 pour un jeton expiré ou inconnu', async () => {
    await http().post('/api/auth/inscription').send(inscription()).expect(201);
    await t.prisma.jetonCompte.updateMany({ data: { dateExpiration: new Date(Date.now() - 1) } });
    const expire = await http()
      .post('/api/auth/activation')
      .send({ jeton: t.emails.dernierJeton('amina@example.test') });
    expect(expire.status).toBe(410);

    const inconnu = await http().post('/api/auth/activation').send({ jeton: 'inconnu' });
    expect(inconnu.status).toBe(410);
  });

  it('n’active jamais en GET (les antivirus de messagerie ouvrent les liens)', async () => {
    await http().post('/api/auth/inscription').send(inscription()).expect(201);
    const jeton = t.emails.dernierJeton('amina@example.test');
    expect((await http().get(`/api/auth/activation?jeton=${jeton}`)).status).toBe(404);
  });

  it('renvoyer : nouveau jeton qui remplace l’ancien, réponse identique pour un email inconnu', async () => {
    await http().post('/api/auth/inscription').send(inscription()).expect(201);
    const ancien = t.emails.dernierJeton('amina@example.test');

    const connu = await http()
      .post('/api/auth/activation/renvoyer')
      .send({ email: 'amina@example.test' });
    const inconnu = await http()
      .post('/api/auth/activation/renvoyer')
      .send({ email: 'personne@example.test' });
    expect(connu.status).toBe(202);
    expect(inconnu.status).toBe(202);
    expect(inconnu.body).toEqual(connu.body);
    expect(t.emails.jobs).toHaveLength(2); // inscription + renvoi, rien pour l'inconnu

    expect((await http().post('/api/auth/activation').send({ jeton: ancien })).status).toBe(410);
    const nouveau = t.emails.dernierJeton('amina@example.test');
    expect((await http().post('/api/auth/activation').send({ jeton: nouveau })).status).toBe(200);
  });
});

describe('POST /api/auth/connexion', () => {
  it('ouvre une session qui donne accès à GET /api/auth/moi', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const agent = await seConnecter(t.app, etudiant.email);
    const moi = await agent.get('/api/auth/moi');
    expect(moi.status).toBe(200);
    expect(moi.body).toMatchObject({ id: etudiant.id, role: 'ETUDIANT', email: etudiant.email });
    expect(moi.body).not.toHaveProperty('motDePasseHash');
  });

  it('donne le dossier actif de l’étudiant dans /moi', async () => {
    const agent = await inscrireEtActiver();
    const moi = await agent.get('/api/auth/moi');
    expect(moi.body.dossierActif).toMatchObject({ statut: 'PROSPECT' });
    expect(moi.body.dossierActif.reference).toMatch(/^CI-/);
  });

  it('même réponse 401 pour un mauvais mot de passe et un email inconnu', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const mauvais = await http()
      .post('/api/auth/connexion')
      .send({ email: etudiant.email, motDePasse: 'mauvais-mot-de-passe' });
    const inconnu = await http()
      .post('/api/auth/connexion')
      .send({ email: 'inconnu@example.test', motDePasse: 'mauvais-mot-de-passe' });
    expect(mauvais.status).toBe(401);
    expect(inconnu.status).toBe(401);
    expect(inconnu.body).toEqual(mauvais.body);
    expect(mauvais.headers['set-cookie']).toBeUndefined();
  });

  it('bloque un compte après 5 échecs, même avec le bon mot de passe (429)', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    for (let i = 0; i < 5; i++) {
      await http()
        .post('/api/auth/connexion')
        .send({ email: etudiant.email, motDePasse: 'mauvais-mot-de-passe' })
        .expect(401);
    }
    const sixieme = await http()
      .post('/api/auth/connexion')
      .send({ email: etudiant.email, motDePasse: MOT_DE_PASSE });
    expect(sixieme.status).toBe(429);
    expect(Number(sixieme.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('remet le compteur à zéro après une connexion réussie', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const echouer = () =>
      http()
        .post('/api/auth/connexion')
        .send({ email: etudiant.email, motDePasse: 'mauvais-mot-de-passe' })
        .expect(401);
    for (let i = 0; i < 4; i++) await echouer();
    await seConnecter(t.app, etudiant.email);
    for (let i = 0; i < 4; i++) await echouer();
    await seConnecter(t.app, etudiant.email);
  });

  it('refuse un compte désactivé (403)', async () => {
    const conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER', 'DESACTIVE');
    const reponse = await http()
      .post('/api/auth/connexion')
      .send({ email: conseiller.email, motDePasse: MOT_DE_PASSE });
    expect(reponse.status).toBe(403);
    expect(reponse.body.code).toBe('COMPTE_DESACTIVE');
  });
});

describe('sessions : rafraîchissement et déconnexion', () => {
  it('sans cookie d’accès valide : 401 sur une route protégée', async () => {
    expect((await http().get('/api/auth/moi')).status).toBe(401);
    const falsifie = await http().get('/api/auth/moi').set('Cookie', 'ci_acces=pas-un-jwt');
    expect(falsifie.status).toBe(401);
    expect(falsifie.body.code).toBe('NON_AUTHENTIFIE');
  });

  it('tourne le jeton de rafraîchissement ; un jeton déjà tourné révoque toute la famille', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const connexion = await http()
      .post('/api/auth/connexion')
      .send({ email: etudiant.email, motDePasse: MOT_DE_PASSE });
    const r1 = lireCookie(connexion.headers, 'ci_rafraichissement')!;

    const rafraichi = await http()
      .post('/api/auth/rafraichir')
      .set('Cookie', `ci_rafraichissement=${r1}`);
    expect(rafraichi.status).toBe(200);
    const r2 = lireCookie(rafraichi.headers, 'ci_rafraichissement')!;
    const acces = lireCookie(rafraichi.headers, 'ci_acces')!;
    expect(r2).not.toBe(r1);
    expect((await http().get('/api/auth/moi').set('Cookie', `ci_acces=${acces}`)).status).toBe(200);

    // Rejeu de r1 (volé) : refusé, et r2 (légitime) est révoqué avec lui
    const rejeu = await http()
      .post('/api/auth/rafraichir')
      .set('Cookie', `ci_rafraichissement=${r1}`);
    expect(rejeu.status).toBe(401);
    const apres = await http()
      .post('/api/auth/rafraichir')
      .set('Cookie', `ci_rafraichissement=${r2}`);
    expect(apres.status).toBe(401);
  });

  it('refuse de rafraîchir une session expirée ou un compte désactivé depuis', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const connexion = await http()
      .post('/api/auth/connexion')
      .send({ email: etudiant.email, motDePasse: MOT_DE_PASSE });
    const jeton = lireCookie(connexion.headers, 'ci_rafraichissement')!;

    await t.prisma.utilisateur.update({
      where: { id: etudiant.id },
      data: { statutCompte: 'DESACTIVE' },
    });
    const desactive = await http()
      .post('/api/auth/rafraichir')
      .set('Cookie', `ci_rafraichissement=${jeton}`);
    expect(desactive.status).toBe(401);

    const autre = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const c2 = await http()
      .post('/api/auth/connexion')
      .send({ email: autre.email, motDePasse: MOT_DE_PASSE });
    await t.prisma.sessionUtilisateur.updateMany({
      where: { utilisateurId: autre.id },
      data: { dateExpiration: new Date(Date.now() - 1) },
    });
    const expiree = await http()
      .post('/api/auth/rafraichir')
      .set('Cookie', `ci_rafraichissement=${lireCookie(c2.headers, 'ci_rafraichissement')}`);
    expect(expiree.status).toBe(401);
  });

  it('déconnexion : révoque la session et efface les cookies', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const agent = await seConnecter(t.app, etudiant.email);
    const reponse = await agent.post('/api/auth/deconnexion');
    expect(reponse.status).toBe(204);
    expect((reponse.headers['set-cookie'] as unknown as string[]).join('\n')).toMatch(
      /ci_rafraichissement=;.*Expires=Thu, 01 Jan 1970/,
    );
    expect(
      await t.prisma.sessionUtilisateur.count({
        where: { utilisateurId: etudiant.id, dateRevocation: null },
      }),
    ).toBe(0);
    expect((await agent.post('/api/auth/rafraichir')).status).toBe(401);
  });
});

describe('mot de passe oublié', () => {
  it('202 identique pour un email connu ou inconnu ; aucun email pour l’inconnu', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const connu = await http().post('/api/auth/mot-de-passe/oubli').send({ email: etudiant.email });
    const inconnu = await http()
      .post('/api/auth/mot-de-passe/oubli')
      .send({ email: 'personne@example.test' });
    expect(connu.status).toBe(202);
    expect(inconnu.status).toBe(202);
    expect(inconnu.body).toEqual(connu.body);
    expect(t.emails.jobs.map((j) => j.job.destinataire)).toEqual([etudiant.email]);
    expect(t.emails.jobs[0]!.job.texte).toContain('/reinitialisation#jeton=');
  });

  it('change le mot de passe, révoque les anciennes sessions, jeton à usage unique', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const ancienneSession = await seConnecter(t.app, etudiant.email);
    await http().post('/api/auth/mot-de-passe/oubli').send({ email: etudiant.email }).expect(202);
    const jeton = t.emails.dernierJeton(etudiant.email);

    const nouveau = 'un-tout-nouveau-mot-de-passe';
    const reponse = await http()
      .post('/api/auth/mot-de-passe/reinitialiser')
      .send({ jeton, motDePasse: nouveau });
    expect(reponse.status).toBe(200);
    expect(lireCookie(reponse.headers, 'ci_acces')).toBeTruthy();

    expect((await ancienneSession.post('/api/auth/rafraichir')).status).toBe(401);
    await http()
      .post('/api/auth/connexion')
      .send({ email: etudiant.email, motDePasse: MOT_DE_PASSE })
      .expect(401);
    await http()
      .post('/api/auth/connexion')
      .send({ email: etudiant.email, motDePasse: nouveau })
      .expect(200);

    const rejeu = await http()
      .post('/api/auth/mot-de-passe/reinitialiser')
      .send({ jeton, motDePasse: 'encore-un-autre-mot-de-passe' });
    expect(rejeu.status).toBe(410);
  });

  it('le jeton expire au bout d’une heure', async () => {
    const etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
    await http().post('/api/auth/mot-de-passe/oubli').send({ email: etudiant.email }).expect(202);
    const ligne = await t.prisma.jetonCompte.findFirstOrThrow({
      where: { type: 'REINITIALISATION' },
    });
    expect(ligne.dateExpiration.getTime() - ligne.dateCreation.getTime()).toBe(60 * 60 * 1000);
  });

  it('un jeton d’activation ne sert pas à changer le mot de passe', async () => {
    await http().post('/api/auth/inscription').send(inscription()).expect(201);
    const reponse = await http()
      .post('/api/auth/mot-de-passe/reinitialiser')
      .send({ jeton: t.emails.dernierJeton('amina@example.test'), motDePasse: MOT_DE_PASSE });
    expect(reponse.status).toBe(410);
  });
});
