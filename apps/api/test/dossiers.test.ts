// Phase 2 : machine à états du dossier, historique, assignation, un seul dossier actif par étudiant.
import { randomUUID } from 'node:crypto';
import { ciblesAutorisees, ETATS_ACTIFS, StatutDossier } from '@campusinfo/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DossierService } from '../src/dossiers/dossier.service.ts';
import { ErreurMetier } from '../src/commun/erreurs.ts';
import { type AppTest, demarrerAppTest, viderBase } from './app-test.ts';
import { creerDossier, creerUtilisateur, seConnecter } from './fixtures.ts';

let t: AppTest;
let service: DossierService;

beforeAll(async () => {
  t = await demarrerAppTest();
  service = t.app.get(DossierService);
});
afterAll(() => t.app.close());

let etudiant: { id: string; email: string };
let conseiller: { id: string; email: string };
let admin: { id: string; email: string };

beforeEach(async () => {
  await viderBase(t.prisma);
  t.compteurs.vider();
  etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
  conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
  admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
});

const tousLesStatuts = Object.values(StatutDossier);

/** Dossier à un statut donné, assigné au conseiller. Une SUSPENSION part d'un état d'origine connu. */
const dossierA = (statut: StatutDossier) =>
  creerDossier(t.prisma, etudiant.id, conseiller.id, statut);

const motifPour = (vers: StatutDossier) =>
  vers === 'SUSPENDU' || vers === 'ANNULE' ? 'Motif' : undefined;

describe('DossierService.changerStatut : transitions autorisées', () => {
  // Chaque (depuis, vers) autorisé par le graphe, sauf le retour de SUSPENDU (testé à part, il dépend de l'origine).
  const cas = tousLesStatuts.flatMap((depuis) =>
    ciblesAutorisees(depuis)
      .filter(() => depuis !== 'SUSPENDU')
      .map((vers) => [depuis, vers] as const),
  );

  it.each(cas)('%s → %s', async (depuis, vers) => {
    const dossier = await dossierA(depuis);
    const resultat = await service.changerStatut({
      dossierId: dossier.id,
      vers,
      auteurId: admin.id,
      motif: motifPour(vers),
    });
    expect(resultat).toEqual({ ancien: depuis, nouveau: vers });

    const apres = await t.prisma.dossier.findUniqueOrThrow({ where: { id: dossier.id } });
    expect(apres.statut).toBe(vers);
    expect(apres.dateCloture !== null).toBe(vers === 'ARCHIVE');

    const historique = await t.prisma.historiqueStatut.findMany({
      where: { dossierId: dossier.id },
    });
    expect(historique).toHaveLength(1);
    expect(historique[0]).toMatchObject({
      ancien: depuis,
      nouveau: vers,
      auteurId: admin.id,
      motif: motifPour(vers) ?? null,
    });
  });
});

describe('DossierService.changerStatut : transitions interdites', () => {
  const interdites = tousLesStatuts.flatMap((depuis) =>
    tousLesStatuts
      .filter((vers) => !ciblesAutorisees(depuis).includes(vers))
      .map((vers) => [depuis, vers] as const),
  );

  it('refuse toutes les transitions hors graphe avec 422, sans rien écrire', async () => {
    expect(interdites.length).toBeGreaterThan(100);
    for (const [depuis, vers] of interdites) {
      const dossier = await dossierA(depuis);
      const erreur = await service
        .changerStatut({ dossierId: dossier.id, vers, auteurId: admin.id, motif: 'Motif' })
        .catch((e: unknown) => e);
      expect(erreur, `${depuis} → ${vers}`).toBeInstanceOf(ErreurMetier);
      expect((erreur as ErreurMetier).getStatus()).toBe(422);
      expect((erreur as ErreurMetier).getResponse()).toMatchObject({
        code: 'TRANSITION_INTERDITE',
      });
      await t.prisma.dossier.delete({ where: { id: dossier.id } });
    }
    expect(await t.prisma.historiqueStatut.count()).toBe(0);
  }, 120_000);

  it('un dossier archivé ne bouge plus', async () => {
    const dossier = await dossierA('ARCHIVE');
    for (const vers of tousLesStatuts) {
      await expect(
        service.changerStatut({ dossierId: dossier.id, vers, auteurId: admin.id, motif: 'x' }),
      ).rejects.toBeInstanceOf(ErreurMetier);
    }
  });

  it('dossier inconnu : 404', async () => {
    const erreur = await service
      .changerStatut({ dossierId: randomUUID(), vers: 'BILAN_EN_COURS', auteurId: admin.id })
      .catch((e: unknown) => e);
    expect((erreur as ErreurMetier).getStatus()).toBe(404);
  });
});

describe('SUSPENDU et ANNULE', () => {
  it.each(ETATS_ACTIFS.flatMap((e) => [[e, 'SUSPENDU'] as const, [e, 'ANNULE'] as const]))(
    '%s → %s exige un motif',
    async (depuis, vers) => {
      const dossier = await dossierA(depuis);
      for (const motif of [undefined, '', '   ']) {
        const erreur = await service
          .changerStatut({ dossierId: dossier.id, vers, auteurId: admin.id, motif })
          .catch((e: unknown) => e);
        expect((erreur as ErreurMetier).getStatus()).toBe(422);
        expect((erreur as ErreurMetier).getResponse()).toMatchObject({ code: 'MOTIF_REQUIS' });
      }
      expect((await t.prisma.dossier.findUniqueOrThrow({ where: { id: dossier.id } })).statut).toBe(
        depuis,
      );
    },
  );

  it.each(ETATS_ACTIFS)(
    'depuis %s : suspension puis retour à l’état d’origine',
    async (origine) => {
      const dossier = await dossierA(origine);
      const base = { dossierId: dossier.id, auteurId: admin.id };
      await service.changerStatut({ ...base, vers: 'SUSPENDU', motif: 'Facture impayée' });
      // Retour vers un autre état que l'origine : interdit.
      for (const autre of ETATS_ACTIFS.filter((e) => e !== origine)) {
        await expect(service.changerStatut({ ...base, vers: autre })).rejects.toMatchObject({
          status: 422,
        });
      }
      await service.changerStatut({ ...base, vers: origine, motif: 'Régularisé' });
      expect((await t.prisma.dossier.findUniqueOrThrow({ where: { id: dossier.id } })).statut).toBe(
        origine,
      );
    },
  );

  it('retour à l’origine après deux suspensions successives : la dernière fait foi', async () => {
    const dossier = await dossierA('ATTENTE_ACOMPTE');
    const base = { dossierId: dossier.id, auteurId: admin.id };
    await service.changerStatut({ ...base, vers: 'SUSPENDU', motif: 'a' });
    await service.changerStatut({ ...base, vers: 'ATTENTE_ACOMPTE' });
    await service.changerStatut({ ...base, vers: 'DOCUMENTS_EN_COLLECTE' });
    await service.changerStatut({ ...base, vers: 'SUSPENDU', motif: 'b' });
    await expect(service.changerStatut({ ...base, vers: 'ATTENTE_ACOMPTE' })).rejects.toMatchObject(
      { status: 422 },
    );
    await service.changerStatut({ ...base, vers: 'DOCUMENTS_EN_COLLECTE' });
  });

  it('SUSPENDU → ANNULE (délai de régularisation dépassé) → ARCHIVE', async () => {
    const dossier = await dossierA('VISA_EN_COURS');
    const base = { dossierId: dossier.id, auteurId: admin.id };
    await service.changerStatut({ ...base, vers: 'SUSPENDU', motif: 'Impayé' });
    await service.changerStatut({ ...base, vers: 'ANNULE', motif: 'Délai dépassé' });
    await service.changerStatut({ ...base, vers: 'ARCHIVE' });
    const historique = await t.prisma.historiqueStatut.findMany({
      where: { dossierId: dossier.id },
    });
    expect(historique.map((h) => h.nouveau).sort()).toEqual(['ANNULE', 'ARCHIVE', 'SUSPENDU']);
  });
});

describe('RECOMMANDATIONS_PROPOSEES exige un conseiller assigné', () => {
  it('422 CONSEILLER_REQUIS sans conseiller', async () => {
    const dossier = await creerDossier(t.prisma, etudiant.id, null, 'BILAN_EN_COURS');
    await expect(
      service.changerStatut({
        dossierId: dossier.id,
        vers: 'RECOMMANDATIONS_PROPOSEES',
        auteurId: admin.id,
      }),
    ).rejects.toMatchObject({ response: { code: 'CONSEILLER_REQUIS' } });
  });
});

describe('transaction', () => {
  it('la transition suit la transaction de l’appelant : annulée avec elle', async () => {
    const dossier = await dossierA('PROSPECT');
    await t.prisma
      .$transaction(async (tx) => {
        await service.changerStatut(
          { dossierId: dossier.id, vers: 'BILAN_EN_COURS', auteurId: admin.id },
          tx,
        );
        throw new Error('échec après la transition');
      })
      .catch(() => undefined);
    expect((await t.prisma.dossier.findUniqueOrThrow({ where: { id: dossier.id } })).statut).toBe(
      'PROSPECT',
    );
    expect(await t.prisma.historiqueStatut.count()).toBe(0);
  });

  it('deux transitions simultanées : une seule réussit', async () => {
    const dossier = await dossierA('ATTENTE_REPONSES');
    const base = { dossierId: dossier.id, auteurId: admin.id };
    const resultats = await Promise.allSettled([
      service.changerStatut({ ...base, vers: 'CHOIX_OFFRE' }),
      service.changerStatut({ ...base, vers: 'REFUSE' }),
    ]);
    expect(resultats.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await t.prisma.historiqueStatut.count()).toBe(1);
  });
});

describe('POST /api/dossiers/:id/statut', () => {
  it('le conseiller assigné change le statut ; la réponse porte le nouveau statut et les suites possibles', async () => {
    const dossier = await dossierA('PROSPECT');
    const agent = await seConnecter(t.app, conseiller.email);
    const reponse = await agent
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'BILAN_EN_COURS' });
    expect(reponse.status).toBe(200);
    expect(reponse.body.statut).toBe('BILAN_EN_COURS');
    expect(reponse.body.transitionsPossibles).toContain('RECOMMANDATIONS_PROPOSEES');
  });

  it('transition interdite : 422 avec le code', async () => {
    const dossier = await dossierA('PROSPECT');
    const agent = await seConnecter(t.app, admin.email);
    const reponse = await agent
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'PARTI' });
    expect(reponse.status).toBe(422);
    expect(reponse.body.code).toBe('TRANSITION_INTERDITE');
  });

  it('statut inconnu : 400', async () => {
    const dossier = await dossierA('PROSPECT');
    const agent = await seConnecter(t.app, admin.email);
    const reponse = await agent
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'N_IMPORTE_QUOI' });
    expect(reponse.status).toBe(400);
  });

  it('conseiller non assigné : 403', async () => {
    const dossier = await creerDossier(t.prisma, etudiant.id, null);
    const agent = await seConnecter(t.app, conseiller.email);
    const reponse = await agent
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'BILAN_EN_COURS' });
    expect(reponse.status).toBe(403);
  });

  it('étudiant d’un autre dossier : 403', async () => {
    const dossier = await dossierA('PROSPECT');
    const autre = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const reponse = await (
      await seConnecter(t.app, autre.email)
    )
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'ANNULE', motif: 'x' });
    expect(reponse.status).toBe(403);
  });

  it('étudiant propriétaire : peut abandonner (avec motif) mais pas avancer son dossier', async () => {
    const dossier = await dossierA('PROSPECT');
    const agent = await seConnecter(t.app, etudiant.email);
    const avance = await agent
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'BILAN_EN_COURS' });
    expect(avance.status).toBe(403);

    const sansMotif = await agent
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'ANNULE' });
    expect(sansMotif.status).toBe(422);

    const abandon = await agent
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'ANNULE', motif: 'Je renonce' });
    expect(abandon.status).toBe(200);
    expect(abandon.body.statut).toBe('ANNULE');
  });

  it('étudiant : peut refuser les recommandations (retour au bilan)', async () => {
    const dossier = await dossierA('RECOMMANDATIONS_PROPOSEES');
    const reponse = await (
      await seConnecter(t.app, etudiant.email)
    )
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'BILAN_EN_COURS' });
    expect(reponse.status).toBe(200);
  });

  it('sans session : 401', async () => {
    const dossier = await dossierA('PROSPECT');
    const { default: request } = await import('supertest');
    const reponse = await request(t.app.getHttpServer())
      .post(`/api/dossiers/${dossier.id}/statut`)
      .send({ statut: 'BILAN_EN_COURS' });
    expect(reponse.status).toBe(401);
  });
});

describe('GET /api/dossiers/:id/historique', () => {
  it('liste les transitions, la plus récente d’abord, avec l’auteur ; accès contrôlé', async () => {
    const dossier = await dossierA('PROSPECT');
    const base = { dossierId: dossier.id, auteurId: conseiller.id };
    await service.changerStatut({ ...base, vers: 'BILAN_EN_COURS' });
    await service.changerStatut({ ...base, vers: 'SUSPENDU', motif: 'Impayé' });

    const reponse = await (
      await seConnecter(t.app, etudiant.email)
    ).get(`/api/dossiers/${dossier.id}/historique`);
    expect(reponse.status).toBe(200);
    expect(reponse.body.map((h: { nouveau: string }) => h.nouveau)).toEqual([
      'SUSPENDU',
      'BILAN_EN_COURS',
    ]);
    expect(reponse.body[0]).toMatchObject({
      ancien: 'BILAN_EN_COURS',
      motif: 'Impayé',
      auteur: { id: conseiller.id, role: 'CONSEILLER' },
    });

    const autre = await creerUtilisateur(t.prisma, 'ETUDIANT');
    expect(
      (await (await seConnecter(t.app, autre.email)).get(`/api/dossiers/${dossier.id}/historique`))
        .status,
    ).toBe(403);
  });
});

describe('PUT /api/dossiers/:id/conseiller', () => {
  it('l’administrateur assigne puis réassigne ; l’accès suit ; tout est audité', async () => {
    const dossier = await creerDossier(t.prisma, etudiant.id);
    const autreConseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
    const agentAdmin = await seConnecter(t.app, admin.email);

    const r1 = await agentAdmin
      .put(`/api/dossiers/${dossier.id}/conseiller`)
      .send({ conseillerId: conseiller.id });
    expect(r1.status).toBe(200);
    expect(r1.body.conseiller.id).toBe(conseiller.id);
    expect(
      (await (await seConnecter(t.app, conseiller.email)).get(`/api/dossiers/${dossier.id}`))
        .status,
    ).toBe(200);

    const r2 = await agentAdmin
      .put(`/api/dossiers/${dossier.id}/conseiller`)
      .send({ conseillerId: autreConseiller.id });
    expect(r2.status).toBe(200);
    expect(
      (await (await seConnecter(t.app, conseiller.email)).get(`/api/dossiers/${dossier.id}`))
        .status,
    ).toBe(403);

    const audit = await t.prisma.journalAudit.findMany({
      where: { entiteId: dossier.id },
      orderBy: { id: 'asc' },
    });
    expect(audit.map((a) => a.action)).toEqual(['DOSSIER_ASSIGNE', 'DOSSIER_REASSIGNE']);
    expect(audit[0]?.acteurId).toBe(admin.id);
  });

  it('un administrateur peut aussi être assigné (il a un profil conseiller)', async () => {
    const dossier = await creerDossier(t.prisma, etudiant.id);
    const reponse = await (
      await seConnecter(t.app, admin.email)
    )
      .put(`/api/dossiers/${dossier.id}/conseiller`)
      .send({ conseillerId: admin.id });
    expect(reponse.status).toBe(200);
  });

  it('refuse un étudiant, un compte inactif, un identifiant inconnu et un dossier archivé', async () => {
    const dossier = await creerDossier(t.prisma, etudiant.id);
    const agentAdmin = await seConnecter(t.app, admin.email);
    const inactif = await creerUtilisateur(t.prisma, 'CONSEILLER', 'INACTIF');
    const put = (id: string) =>
      agentAdmin.put(`/api/dossiers/${dossier.id}/conseiller`).send({ conseillerId: id });

    expect((await put(etudiant.id)).status).toBe(422);
    expect((await put(inactif.id)).status).toBe(422);
    expect((await put(randomUUID())).status).toBe(422);
    expect((await agentAdmin.put(`/api/dossiers/${dossier.id}/conseiller`).send({})).status).toBe(
      400,
    );

    await t.prisma.dossier.update({ where: { id: dossier.id }, data: { statut: 'ARCHIVE' } });
    expect((await put(conseiller.id)).status).toBe(422);
  });

  it('refusé au conseiller (même assigné) et à l’étudiant : 403', async () => {
    const dossier = await dossierA('PROSPECT');
    for (const compte of [conseiller, etudiant]) {
      const reponse = await (
        await seConnecter(t.app, compte.email)
      )
        .put(`/api/dossiers/${dossier.id}/conseiller`)
        .send({ conseillerId: conseiller.id });
      expect(reponse.status).toBe(403);
    }
  });
});

describe('un seul dossier actif par étudiant', () => {
  it('refuse un second dossier tant que le premier n’est pas ARCHIVE', async () => {
    await dossierA('PARTI');
    const agent = await seConnecter(t.app, etudiant.email);
    const reponse = await agent.post('/api/dossiers');
    expect(reponse.status).toBe(409);
    expect(reponse.body.code).toBe('DOSSIER_ACTIF_EXISTANT');
  });

  it('autorise un nouveau dossier après ARCHIVE, avec sa référence et son historique', async () => {
    const ancien = await dossierA('ARCHIVE');
    const agent = await seConnecter(t.app, etudiant.email);
    const reponse = await agent.post('/api/dossiers');
    expect(reponse.status).toBe(201);
    expect(reponse.body).toMatchObject({ statut: 'PROSPECT', conseiller: null });
    expect(reponse.body.id).not.toBe(ancien.id);
    expect(reponse.body.reference).toMatch(/^CI-\d{4}-\d{4}$/);
    expect(await t.prisma.historiqueStatut.count({ where: { dossierId: reponse.body.id } })).toBe(
      1,
    );

    expect((await agent.post('/api/dossiers')).status).toBe(409);
    expect((await agent.get('/api/dossiers')).body).toHaveLength(2);
  });

  it('deux créations simultanées : une seule aboutit', async () => {
    await dossierA('ARCHIVE');
    const agent = await seConnecter(t.app, etudiant.email);
    const reponses = await Promise.all([agent.post('/api/dossiers'), agent.post('/api/dossiers')]);
    expect(reponses.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('la base refuse deux dossiers actifs même en contournant le service', async () => {
    await dossierA('PROSPECT');
    await expect(dossierA('BILAN_EN_COURS')).rejects.toMatchObject({ code: 'P2002' });
  });

  it('réservé aux étudiants : le conseiller reçoit 403', async () => {
    const reponse = await (await seConnecter(t.app, conseiller.email)).post('/api/dossiers');
    expect(reponse.status).toBe(403);
  });
});
