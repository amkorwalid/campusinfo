// Règles d'accès (critère de fin de la phase 1) : chacun ne voit que les dossiers auxquels il a droit.
// Conseiller assigné, administrateur ou étudiant propriétaire ; tout autre utilisateur reçoit 403.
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

let comptes: Record<
  'etudiantA' | 'etudiantB' | 'conseiller1' | 'conseiller2' | 'admin',
  { id: string; email: string }
>;
let dossierA: { id: string };
let dossierB: { id: string };

beforeEach(async () => {
  await viderBase(t.prisma);
  t.compteurs.vider();
  comptes = {
    etudiantA: await creerUtilisateur(t.prisma, 'ETUDIANT'),
    etudiantB: await creerUtilisateur(t.prisma, 'ETUDIANT'),
    conseiller1: await creerUtilisateur(t.prisma, 'CONSEILLER'),
    conseiller2: await creerUtilisateur(t.prisma, 'CONSEILLER'),
    admin: await creerUtilisateur(t.prisma, 'ADMINISTRATEUR'),
  };
  dossierA = await creerDossier(t.prisma, comptes.etudiantA.id, comptes.conseiller1.id);
  dossierB = await creerDossier(t.prisma, comptes.etudiantB.id, null); // non assigné
});

const lire = async (compte: keyof typeof comptes, dossierId: string) =>
  (await seConnecter(t.app, comptes[compte].email)).get(`/api/dossiers/${dossierId}`);

describe('GET /api/dossiers/:dossierId', () => {
  it('sans session : 401', async () => {
    const reponse = await request(t.app.getHttpServer()).get(`/api/dossiers/${dossierA.id}`);
    expect(reponse.status).toBe(401);
  });

  it('étudiant A vers le dossier de B : 403', async () => {
    const reponse = await lire('etudiantA', dossierB.id);
    expect(reponse.status).toBe(403);
    expect(reponse.body.code).toBe('ACCES_REFUSE');
    expect(JSON.stringify(reponse.body)).not.toContain(comptes.etudiantB.id);
  });

  it('étudiant B vers le dossier de A : 403', async () => {
    expect((await lire('etudiantB', dossierA.id)).status).toBe(403);
  });

  it('conseiller vers un dossier assigné à un autre conseiller : 403', async () => {
    expect((await lire('conseiller2', dossierA.id)).status).toBe(403);
  });

  it('conseiller vers un dossier non assigné : 403', async () => {
    expect((await lire('conseiller1', dossierB.id)).status).toBe(403);
  });

  it('étudiant propriétaire : 200', async () => {
    const reponse = await lire('etudiantA', dossierA.id);
    expect(reponse.status).toBe(200);
    expect(reponse.body).toMatchObject({
      id: dossierA.id,
      statut: 'PROSPECT',
      etudiant: { id: comptes.etudiantA.id },
      conseiller: { id: comptes.conseiller1.id },
    });
  });

  it('conseiller assigné : 200', async () => {
    expect((await lire('conseiller1', dossierA.id)).status).toBe(200);
  });

  it('administrateur, même sur un dossier non assigné : 200', async () => {
    expect((await lire('admin', dossierA.id)).status).toBe(200);
    expect((await lire('admin', dossierB.id)).status).toBe(200);
  });

  it('dossier inexistant ou identifiant mal formé : 404', async () => {
    expect((await lire('admin', randomUUID())).status).toBe(404);
    expect((await lire('etudiantA', 'pas-un-uuid')).status).toBe(404);
  });

  it('l’accès suit la réassignation : l’ancien conseiller perd l’accès', async () => {
    await t.prisma.dossier.update({
      where: { id: dossierA.id },
      data: { conseillerId: comptes.conseiller2.id },
    });
    expect((await lire('conseiller1', dossierA.id)).status).toBe(403);
    expect((await lire('conseiller2', dossierA.id)).status).toBe(200);
  });
});

describe('GET /api/dossiers : liste filtrée selon le rôle', () => {
  const ids = async (compte: keyof typeof comptes) => {
    const reponse = await (await seConnecter(t.app, comptes[compte].email)).get('/api/dossiers');
    expect(reponse.status).toBe(200);
    return (reponse.body as { id: string }[]).map((d) => d.id).sort();
  };

  it('étudiant : seulement le sien', async () => {
    expect(await ids('etudiantA')).toEqual([dossierA.id]);
    expect(await ids('etudiantB')).toEqual([dossierB.id]);
  });

  it('conseiller : seulement ses dossiers assignés', async () => {
    expect(await ids('conseiller1')).toEqual([dossierA.id]);
    expect(await ids('conseiller2')).toEqual([]);
  });

  it('administrateur : tous', async () => {
    expect(await ids('admin')).toEqual([dossierA.id, dossierB.id].sort());
  });

  it('sans session : 401', async () => {
    expect((await request(t.app.getHttpServer()).get('/api/dossiers')).status).toBe(401);
  });
});

describe('routes publiques', () => {
  it('GET /api/sante reste accessible sans session', async () => {
    const reponse = await request(t.app.getHttpServer()).get('/api/sante');
    expect([200, 503]).toContain(reponse.status); // selon que Redis et le stockage tournent
  });
});
