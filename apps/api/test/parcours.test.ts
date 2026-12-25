// Phase 4 : candidatures, choix de l'offre, visa, logement et accueil.
// Critère de fin : un dossier de démo va de CANDIDATURES_EN_COURS à PREPARATION_DEPART par l'API.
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

const PDF = Buffer.from('%PDF-1.7\nlettre d’admission\n%%EOF');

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
let programmes: { id: string }[];

beforeEach(async () => {
  await viderBase(t.prisma);
  t.compteurs.vider();
  t.emails.vider();
  t.stockage.vider();
  etudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
  autreEtudiant = await creerUtilisateur(t.prisma, 'ETUDIANT');
  conseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
  autreConseiller = await creerUtilisateur(t.prisma, 'CONSEILLER');
  admin = await creerUtilisateur(t.prisma, 'ADMINISTRATEUR');
  const pays = await t.prisma.pays.create({ data: { code: 'FR', nom: 'France' } });
  const universite = await t.prisma.universite.create({
    data: { nom: 'Université de Lyon', ville: 'Lyon', paysId: pays.id },
  });
  programmes = await Promise.all(
    ['Master IA', 'Master Data', 'Licence Maths'].map((intitule) =>
      t.prisma.programme.create({
        data: { intitule, niveau: 'Master', universiteId: universite.id },
      }),
    ),
  );
  dossier = await creerDossier(t.prisma, etudiant.id, conseiller.id, 'CANDIDATURES_EN_COURS');
});

const agent = (compte: Compte) => seConnecter(t.app, compte.email);
const url = (chemin = '') => `/api/dossiers/${dossier.id}${chemin}`;
const statutDossier = async () =>
  (await t.prisma.dossier.findUniqueOrThrow({ where: { id: dossier.id } })).statut;

const ajouter = async (programme: { id: string }, compte: Compte = conseiller) =>
  (await agent(compte)).post(url('/candidatures')).send({ programmeId: programme.id });

const majCandidature = async (id: string, statut: string, compte: Compte = conseiller) =>
  (await agent(compte)).patch(url(`/candidatures/${id}`)).send({ statut });

const repondre = async (id: string, statut: string, fichier: Buffer = PDF) =>
  (await agent(conseiller))
    .patch(url(`/candidatures/${id}`))
    .field('statut', statut)
    .attach('fichier', fichier, { filename: 'lettre.pdf', contentType: 'application/pdf' });

/** Deux candidatures soumises : le dossier attend les réponses. */
const dossierEnAttenteDeReponses = async () => {
  const a = (await ajouter(programmes[0]!)).body;
  const b = (await ajouter(programmes[1]!)).body;
  await majCandidature(a.id, 'SOUMISE');
  await majCandidature(b.id, 'SOUMISE');
  return { a, b };
};

describe('parcours complet : de CANDIDATURES_EN_COURS à PREPARATION_DEPART', () => {
  it('candidatures, réponses, choix de l’offre, visa accordé', async () => {
    // 1. Le conseiller prépare deux candidatures.
    const a = (await ajouter(programmes[0]!)).body;
    const b = (await ajouter(programmes[1]!)).body;
    expect(a).toMatchObject({ statut: 'EN_PREPARATION', offreChoisie: false });
    expect(a.programme.universite.pays.code).toBe('FR');

    // 2. Soumission : le dossier attend les réponses quand plus aucune n'est en préparation.
    expect((await majCandidature(a.id, 'SOUMISE')).body.dateSoumission).not.toBeNull();
    expect(await statutDossier()).toBe('CANDIDATURES_EN_COURS');
    await majCandidature(b.id, 'SOUMISE');
    expect(await statutDossier()).toBe('ATTENTE_REPONSES');

    // 3. Première réponse, avec la lettre : le dossier attend encore l'autre université.
    const acceptee = await repondre(a.id, 'ACCEPTEE');
    expect(acceptee.status).toBe(200);
    expect(acceptee.body).toMatchObject({ statut: 'ACCEPTEE' });
    expect(acceptee.body.dateReponse).not.toBeNull();
    expect(await statutDossier()).toBe('ATTENTE_REPONSES');

    // La lettre est un document du dossier, consultable par URL signée seulement.
    expect(t.stockage.objets.size).toBe(1);
    const lettre = await t.prisma.document.findUniqueOrThrow({
      where: { id: acceptee.body.documentReponseId },
    });
    expect(lettre).toMatchObject({
      type: 'LETTRE_ADMISSION',
      statut: 'VALIDE',
      dossierId: dossier.id,
    });
    const lien = await (await agent(etudiant)).get(url(`/documents/${lettre.id}/lien`));
    expect(lien.status).toBe(200);

    // 4. Dernière réponse : au moins une acceptation → CHOIX_OFFRE.
    await majCandidature(b.id, 'REFUSEE');
    expect(await statutDossier()).toBe('CHOIX_OFFRE');

    // 5. L'étudiant choisit l'offre : la demande de visa s'ouvre.
    const choix = await (await agent(etudiant)).post(url('/offre')).send({ candidatureId: a.id });
    expect(choix.status).toBe(200);
    expect(choix.body.offreChoisie).toBe(true);
    expect(await statutDossier()).toBe('VISA_EN_COURS');

    const visas = (await (await agent(etudiant)).get(url('/visas'))).body;
    expect(visas).toHaveLength(1);
    expect(visas[0]).toMatchObject({ tentative: 1, statut: 'EN_PREPARATION', candidatureId: a.id });
    expect(visas[0].etapes).toHaveLength(4);

    // 6. Visa : étapes, dépôt, décision.
    const etape = visas[0].etapes[0];
    const agentConseiller = await agent(conseiller);
    const fait = await agentConseiller
      .patch(url(`/visas/${visas[0].id}/etapes/${etape.id}`))
      .send({ faite: true });
    expect(fait.body.etapes.find((e: { id: string }) => e.id === etape.id).faite).toBe(true);
    expect(
      (await agentConseiller.patch(url(`/visas/${visas[0].id}`)).send({ statut: 'DEPOSE' })).body
        .dateDepot,
    ).not.toBeNull();
    expect(await statutDossier()).toBe('VISA_EN_COURS');
    const accorde = await agentConseiller
      .patch(url(`/visas/${visas[0].id}`))
      .send({ statut: 'ACCORDE' });
    expect(accorde.body).toMatchObject({ statut: 'ACCORDE' });
    expect(await statutDossier()).toBe('PREPARATION_DEPART');

    // L'historique raconte tout le parcours, chaque transition avec son auteur.
    const historique = await t.prisma.historiqueStatut.findMany({
      where: { dossierId: dossier.id },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });
    expect(historique.map((h) => h.nouveau)).toEqual([
      'ATTENTE_REPONSES',
      'CHOIX_OFFRE',
      'VISA_EN_COURS',
      'PREPARATION_DEPART',
    ]);
    expect(historique.every((h) => h.auteurId)).toBe(true);

    // L'étudiant a été prévenu par email via la file.
    const jobs = t.emails.jobs.filter((j) => j.job.destinataire === etudiant.email);
    expect(jobs.map((j) => j.nom)).toContain('candidature-mise-a-jour');
    expect(jobs.map((j) => j.nom)).toContain('visa-mise-a-jour');
  });
});

describe('candidatures', () => {
  it('ajout réservé au conseiller du dossier ; un programme une seule fois ; programme inconnu : 422', async () => {
    expect((await ajouter(programmes[0]!, etudiant)).status).toBe(403);
    expect((await ajouter(programmes[0]!, autreConseiller)).status).toBe(403);
    expect((await ajouter(programmes[0]!, admin)).status).toBe(201);
    expect((await ajouter(programmes[0]!)).status).toBe(409);
    expect((await ajouter({ id: randomUUID() })).status).toBe(422);
    expect((await (await agent(conseiller)).post(url('/candidatures')).send({})).status).toBe(400);
  });

  it('ajout impossible avant la collecte des documents ou après le choix', async () => {
    for (const statut of [
      'PROSPECT',
      'DOCUMENTS_EN_COLLECTE',
      'CHOIX_OFFRE',
      'VISA_EN_COURS',
    ] as const) {
      await t.prisma.dossier.update({ where: { id: dossier.id }, data: { statut } });
      const reponse = await ajouter(programmes[0]!);
      expect(reponse.status, statut).toBe(422);
      expect(reponse.body.code).toBe('ETAPE_INCOMPATIBLE');
    }
  });

  it('on peut ajouter une candidature pendant l’attente des réponses : le dossier attend aussi celle-ci', async () => {
    const { a, b } = await dossierEnAttenteDeReponses();
    const c = (await ajouter(programmes[2]!)).body;
    await majCandidature(a.id, 'ACCEPTEE');
    await majCandidature(b.id, 'REFUSEE');
    expect(await statutDossier()).toBe('ATTENTE_REPONSES'); // c n'est pas encore soumise
    await majCandidature(c.id, 'SOUMISE');
    await majCandidature(c.id, 'REFUSEE');
    expect(await statutDossier()).toBe('CHOIX_OFFRE');
  });

  it('aucune acceptation : le dossier passe à REFUSE', async () => {
    const { a, b } = await dossierEnAttenteDeReponses();
    await majCandidature(a.id, 'REFUSEE');
    expect(await statutDossier()).toBe('ATTENTE_REPONSES');
    await majCandidature(b.id, 'REFUSEE');
    expect(await statutDossier()).toBe('REFUSE');
    const derniere = await t.prisma.historiqueStatut.findFirstOrThrow({
      where: { dossierId: dossier.id, nouveau: 'REFUSE' },
    });
    expect(derniere).toMatchObject({ ancien: 'ATTENTE_REPONSES', auteurId: conseiller.id });
  });

  it('liste d’attente : le dossier attend, puis décide quand la liste d’attente se résout', async () => {
    const { a, b } = await dossierEnAttenteDeReponses();
    await majCandidature(a.id, 'LISTE_ATTENTE');
    await majCandidature(b.id, 'REFUSEE');
    expect(await statutDossier()).toBe('ATTENTE_REPONSES');
    await majCandidature(a.id, 'ACCEPTEE');
    expect(await statutDossier()).toBe('CHOIX_OFFRE');
  });

  it('liste d’attente refusée à la fin : REFUSE', async () => {
    const { a, b } = await dossierEnAttenteDeReponses();
    await majCandidature(a.id, 'LISTE_ATTENTE');
    await majCandidature(b.id, 'REFUSEE');
    await majCandidature(a.id, 'REFUSEE');
    expect(await statutDossier()).toBe('REFUSE');
  });

  it('retirer la dernière candidature en attente débloque la décision', async () => {
    const { a, b } = await dossierEnAttenteDeReponses();
    await majCandidature(a.id, 'ACCEPTEE');
    expect(await statutDossier()).toBe('ATTENTE_REPONSES');
    expect((await majCandidature(b.id, 'RETIREE')).status).toBe(200);
    expect(await statutDossier()).toBe('CHOIX_OFFRE');
  });

  it('refuse les transitions interdites avec 422 et ne change rien', async () => {
    const { a, b } = await dossierEnAttenteDeReponses();
    await majCandidature(a.id, 'REFUSEE');
    for (const [id, statut] of [
      [a.id, 'ACCEPTEE'], // REFUSEE est définitif
      [a.id, 'SOUMISE'],
      [b.id, 'EN_PREPARATION'],
      [b.id, 'SOUMISE'], // déjà soumise
    ] as const) {
      const reponse = await majCandidature(id, statut);
      expect(reponse.status, `${id} → ${statut}`).toBe(422);
    }
    expect((await t.prisma.candidature.findUniqueOrThrow({ where: { id: a.id } })).statut).toBe(
      'REFUSEE',
    );
  });

  it('une réponse ne s’enregistre ni avant la soumission, ni tant que le dossier prépare ses candidatures', async () => {
    const a = (await ajouter(programmes[0]!)).body;
    const b = (await ajouter(programmes[1]!)).body;
    expect((await majCandidature(a.id, 'ACCEPTEE')).status).toBe(422); // EN_PREPARATION → ACCEPTEE
    await majCandidature(a.id, 'SOUMISE'); // b reste en préparation : le dossier n'attend pas encore
    expect(await statutDossier()).toBe('CANDIDATURES_EN_COURS');
    const reponse = await majCandidature(a.id, 'ACCEPTEE');
    expect(reponse.status).toBe(422);
    expect(reponse.body.code).toBe('ETAPE_INCOMPATIBLE');
    expect(b.id).toBeDefined();
  });

  it('l’étudiant peut seulement retirer une candidature ; un autre étudiant ou conseiller est refusé', async () => {
    const { a, b } = await dossierEnAttenteDeReponses();
    expect((await majCandidature(a.id, 'ACCEPTEE', etudiant)).status).toBe(403);
    expect((await majCandidature(a.id, 'SOUMISE', etudiant)).status).toBe(403);
    expect((await majCandidature(a.id, 'RETIREE', autreEtudiant)).status).toBe(403);
    expect((await majCandidature(a.id, 'RETIREE', autreConseiller)).status).toBe(403);
    expect((await majCandidature(b.id, 'RETIREE', etudiant)).status).toBe(200);
  });

  it('candidature d’un autre dossier ou inconnue : 404', async () => {
    const autre = await creerDossier(
      t.prisma,
      autreEtudiant.id,
      conseiller.id,
      'CANDIDATURES_EN_COURS',
    );
    const candidatureAutre = await t.prisma.candidature.create({
      data: { dossierId: autre.id, programmeId: programmes[0]!.id },
    });
    expect((await majCandidature(candidatureAutre.id, 'SOUMISE')).status).toBe(404);
    expect((await majCandidature(randomUUID(), 'SOUMISE')).status).toBe(404);
    expect((await majCandidature('pas-un-uuid', 'SOUMISE')).status).toBe(404);
  });

  it('pièce jointe : seulement avec une réponse, PDF/JPEG/PNG, sans fichier orphelin en cas d’échec', async () => {
    const { a } = await dossierEnAttenteDeReponses();
    const agentConseiller = await agent(conseiller);
    // Statut qui n'est pas une réponse.
    const surRetrait = await agentConseiller
      .patch(url(`/candidatures/${a.id}`))
      .field('statut', 'RETIREE')
      .attach('fichier', PDF, 'lettre.pdf');
    expect(surRetrait.status).toBe(400);
    // Faux fichier.
    const faux = await repondre(a.id, 'ACCEPTEE', Buffer.from('MZ\x90 exécutable'));
    expect(faux.status).toBe(415);
    // Transition interdite : le fichier déposé est retiré.
    await majCandidature(a.id, 'REFUSEE');
    const interdite = await repondre(a.id, 'ACCEPTEE');
    expect(interdite.status).toBe(422);
    expect(t.stockage.objets.size).toBe(0);
    expect(await t.prisma.document.count()).toBe(0);
  });

  it('plusieurs lettres d’admission dans le même dossier ne se mélangent pas', async () => {
    const { a, b } = await dossierEnAttenteDeReponses();
    const ra = await repondre(a.id, 'ACCEPTEE');
    const rb = await repondre(b.id, 'ACCEPTEE');
    expect(ra.body.documentReponseId).not.toBe(rb.body.documentReponseId);
    const lettres = await t.prisma.document.findMany({ where: { type: 'LETTRE_ADMISSION' } });
    expect(lettres).toHaveLength(2);
    expect(lettres.every((l) => l.version === 1 && l.versionPrecedenteId === null)).toBe(true);
  });

  it('la liste est lisible par l’étudiant, refusée aux autres', async () => {
    await ajouter(programmes[0]!);
    expect((await (await agent(etudiant)).get(url('/candidatures'))).body).toHaveLength(1);
    expect((await (await agent(autreEtudiant)).get(url('/candidatures'))).status).toBe(403);
    expect((await (await agent(autreConseiller)).get(url('/candidatures'))).status).toBe(403);
    expect((await request(t.app.getHttpServer()).get(url('/candidatures'))).status).toBe(401);
  });
});

describe('choix de l’offre', () => {
  const enChoixOffre = async () => {
    const { a, b } = await dossierEnAttenteDeReponses();
    await majCandidature(a.id, 'ACCEPTEE');
    await majCandidature(b.id, 'ACCEPTEE');
    expect(await statutDossier()).toBe('CHOIX_OFFRE');
    return { a, b };
  };
  const choisir = async (candidatureId: string, compte: Compte = etudiant) =>
    (await agent(compte)).post(url('/offre')).send({ candidatureId });

  it('une seule offre choisie, les autres acceptations restent acceptées', async () => {
    const { a, b } = await enChoixOffre();
    expect((await choisir(a.id)).status).toBe(200);
    const apres = await t.prisma.candidature.findMany({ where: { dossierId: dossier.id } });
    expect(apres.filter((c) => c.offreChoisie).map((c) => c.id)).toEqual([a.id]);
    expect(apres.find((c) => c.id === b.id)?.statut).toBe('ACCEPTEE');
    // Un second choix n'est plus possible : le dossier est passé à VISA_EN_COURS.
    expect((await choisir(b.id)).status).toBe(422);
  });

  it('refuse une candidature non acceptée, d’un autre dossier, inconnue ; refuse hors CHOIX_OFFRE', async () => {
    const { a } = await dossierEnAttenteDeReponses();
    expect((await choisir(a.id)).status).toBe(422); // dossier pas encore en CHOIX_OFFRE
    await majCandidature(a.id, 'ACCEPTEE');
    const c = (await ajouter(programmes[2]!)).body; // encore EN_PREPARATION : bloque la décision ? non, ajoutée avant décision
    expect(c.id).toBeDefined();
    await t.prisma.dossier.update({ where: { id: dossier.id }, data: { statut: 'CHOIX_OFFRE' } });
    expect((await choisir(c.id)).status).toBe(422); // pas ACCEPTEE
    expect((await choisir(randomUUID())).status).toBe(404);
    expect((await choisir(a.id, autreEtudiant)).status).toBe(403);
    expect((await choisir(a.id, autreConseiller)).status).toBe(403);
    expect((await choisir(a.id, conseiller)).status).toBe(200);
  });

  it('l’offre choisie ne peut plus être retirée', async () => {
    const { a } = await enChoixOffre();
    await choisir(a.id);
    const reponse = await majCandidature(a.id, 'RETIREE', conseiller);
    expect(reponse.status).toBe(422);
  });
});

describe('visa', () => {
  let visa: { id: string; etapes: { id: string }[] };
  const patch = async (corps: object, id = visa.id, compte: Compte = conseiller) =>
    (await agent(compte)).patch(url(`/visas/${id}`)).send(corps);
  const visas = async () => (await (await agent(conseiller)).get(url('/visas'))).body;

  beforeEach(async () => {
    const { a } = await dossierEnAttenteDeReponses();
    await majCandidature(a.id, 'ACCEPTEE');
    await majCandidature(
      (await t.prisma.candidature.findFirstOrThrow({ where: { NOT: { id: a.id } } })).id,
      'REFUSEE',
    );
    await (await agent(etudiant)).post(url('/offre')).send({ candidatureId: a.id });
    visa = (await visas())[0];
  });

  it('on ne saute pas d’étape : EN_PREPARATION → ACCORDE ou REFUSE est interdit', async () => {
    expect((await patch({ statut: 'ACCORDE' })).status).toBe(422);
    expect((await patch({ statut: 'REFUSE', motifRefus: 'x' })).status).toBe(422);
    expect((await patch({ statut: 'RECOURS' })).status).toBe(422);
    expect(await statutDossier()).toBe('VISA_EN_COURS');
  });

  it('refus : motif obligatoire, le dossier passe à VISA_REFUSE', async () => {
    await patch({ statut: 'DEPOSE' });
    const sansMotif = await patch({ statut: 'REFUSE' });
    expect(sansMotif.status).toBe(422);
    expect(sansMotif.body.code).toBe('MOTIF_REQUIS');
    expect((await patch({ statut: 'REFUSE', motifRefus: '   ' })).status).toBe(422);
    expect(await statutDossier()).toBe('VISA_EN_COURS');

    const refuse = await patch({ statut: 'REFUSE', motifRefus: 'Ressources insuffisantes' });
    expect(refuse.body).toMatchObject({ statut: 'REFUSE', motifRefus: 'Ressources insuffisantes' });
    expect(await statutDossier()).toBe('VISA_REFUSE');
  });

  it('recours : le dossier repasse à VISA_EN_COURS ; nouveau refus puis accord', async () => {
    await patch({ statut: 'DEPOSE' });
    await patch({ statut: 'REFUSE', motifRefus: 'Dossier incomplet' });
    expect((await patch({ statut: 'RECOURS' })).body.statut).toBe('RECOURS');
    expect(await statutDossier()).toBe('VISA_EN_COURS');
    await patch({ statut: 'REFUSE', motifRefus: 'Recours rejeté' });
    expect(await statutDossier()).toBe('VISA_REFUSE');
    await patch({ statut: 'RECOURS' });
    expect((await patch({ statut: 'ACCORDE' })).body.statut).toBe('ACCORDE');
    expect(await statutDossier()).toBe('PREPARATION_DEPART');
  });

  it('nouvelle tentative après un refus : tentative 2 avec sa checklist ; l’ancienne reste en historique', async () => {
    const nouvelle = async () => (await agent(conseiller)).post(url('/visas')).send({});
    expect((await nouvelle()).status).toBe(422); // dossier en VISA_EN_COURS
    await patch({ statut: 'DEPOSE' });
    await patch({ statut: 'REFUSE', motifRefus: 'Motif' });

    const cree = await nouvelle();
    expect(cree.status).toBe(201);
    expect(cree.body).toMatchObject({ tentative: 2, statut: 'EN_PREPARATION' });
    expect(cree.body.etapes).toHaveLength(4);
    expect(await statutDossier()).toBe('VISA_EN_COURS');

    const liste = await visas();
    expect(
      liste.map((v: { tentative: number; statut: string }) => [v.tentative, v.statut]),
    ).toEqual([
      [1, 'REFUSE'],
      [2, 'EN_PREPARATION'],
    ]);
    // Seule la dernière tentative se modifie.
    expect((await patch({ statut: 'RECOURS' }, visa.id)).status).toBe(422);
    expect((await patch({ statut: 'DEPOSE' }, cree.body.id)).status).toBe(200);
    expect((await nouvelle()).status).toBe(422); // la tentative 2 n'est pas refusée
  });

  it('pas de recours : le dossier refusé peut être archivé', async () => {
    await patch({ statut: 'DEPOSE' });
    await patch({ statut: 'REFUSE', motifRefus: 'Motif' });
    const reponse = await (
      await agent(conseiller)
    )
      .post(url('/statut'))
      .send({ statut: 'ARCHIVE' });
    expect(reponse.status).toBe(200);
    expect(reponse.body.dateCloture).not.toBeNull();
  });

  it('étapes : ajout, modification, suppression, 404 pour une étape d’un autre visa', async () => {
    const agentConseiller = await agent(conseiller);
    const ajout = await agentConseiller
      .post(url(`/visas/${visa.id}/etapes`))
      .send({ libelle: 'Traduction assermentée', echeance: '2027-06-01' });
    expect(ajout.status).toBe(201);
    expect(ajout.body.etapes).toHaveLength(5);
    const etape = ajout.body.etapes.at(-1);
    expect(etape).toMatchObject({ libelle: 'Traduction assermentée', faite: false });

    const modif = await agentConseiller
      .patch(url(`/visas/${visa.id}/etapes/${etape.id}`))
      .send({ faite: true, echeance: null });
    expect(modif.body.etapes.at(-1)).toMatchObject({ faite: true, echeance: null });

    expect((await agentConseiller.delete(url(`/visas/${visa.id}/etapes/${etape.id}`))).status).toBe(
      204,
    );
    expect((await agentConseiller.delete(url(`/visas/${visa.id}/etapes/${etape.id}`))).status).toBe(
      404,
    );
    expect((await visas())[0].etapes).toHaveLength(4);
    expect(
      (await agentConseiller.post(url(`/visas/${visa.id}/etapes`)).send({ libelle: '' })).status,
    ).toBe(400);
  });

  it('l’étudiant voit le visa mais ne le modifie pas ; un autre dossier est inaccessible', async () => {
    expect((await (await agent(etudiant)).get(url('/visas'))).status).toBe(200);
    expect((await patch({ statut: 'DEPOSE' }, visa.id, etudiant)).status).toBe(403);
    expect((await (await agent(etudiant)).post(url('/visas')).send({})).status).toBe(403);
    expect(
      (await (await agent(etudiant)).post(url(`/visas/${visa.id}/etapes`)).send({ libelle: 'x' }))
        .status,
    ).toBe(403);
    for (const compte of [autreEtudiant, autreConseiller]) {
      expect((await (await agent(compte)).get(url('/visas'))).status).toBe(403);
      expect((await patch({ statut: 'DEPOSE' }, visa.id, compte)).status).toBe(403);
    }
    expect((await patch({ statut: 'DEPOSE' }, randomUUID())).status).toBe(404);
  });
});

describe('logement et accueil à l’aéroport', () => {
  beforeEach(async () => {
    await t.prisma.dossier.update({ where: { id: dossier.id }, data: { statut: 'VISA_EN_COURS' } });
  });

  const demander = async (chemin: string, corps: object, compte: Compte = etudiant) =>
    (await agent(compte)).put(url(chemin)).send(corps);
  const traiter = async (chemin: string, corps: object, compte: Compte = conseiller) =>
    (await agent(compte)).patch(url(chemin)).send(corps);

  it('logement : demande, traitement par le conseiller, confirmation', async () => {
    expect((await (await agent(etudiant)).get(url('/logement'))).status).toBe(404);
    const demande = await demander('/logement', { ville: 'Lyon', budgetMax: 450 });
    expect(demande.status).toBe(200);
    expect(demande.body).toMatchObject({ ville: 'Lyon', statut: 'DEMANDEE', budgetMax: '450' });

    expect((await traiter('/logement', { statut: 'EN_COURS' })).body.statut).toBe('EN_COURS');
    const confirme = await traiter('/logement', {
      statut: 'CONFIRMEE',
      optionChoisie: 'Studio rue Garibaldi',
    });
    expect(confirme.body).toMatchObject({
      statut: 'CONFIRMEE',
      optionChoisie: 'Studio rue Garibaldi',
    });
    expect(
      t.emails.jobs.some(
        (j) => j.nom === 'sejour-mise-a-jour' && j.job.destinataire === etudiant.email,
      ),
    ).toBe(true);

    // Une demande confirmée ne se modifie plus par l'étudiant ; il peut l'annuler, puis la refaire.
    expect((await demander('/logement', { ville: 'Paris' })).status).toBe(422);
    expect((await traiter('/logement', { statut: 'ANNULEE' }, etudiant)).body.statut).toBe(
      'ANNULEE',
    );
    const refaite = await demander('/logement', { ville: 'Paris' });
    expect(refaite.body).toMatchObject({ ville: 'Paris', statut: 'DEMANDEE', optionChoisie: null });
  });

  it('accueil à l’aéroport : demande et traitement', async () => {
    const demande = await demander('/accueil-aeroport', {
      numeroVol: 'AT 760',
      dateArrivee: '2027-09-01T14:30:00.000Z',
    });
    expect(demande.body).toMatchObject({ numeroVol: 'AT 760', statut: 'DEMANDEE' });
    expect((await traiter('/accueil-aeroport', { statut: 'CONFIRMEE' })).body.statut).toBe(
      'CONFIRMEE',
    );
    expect((await (await agent(conseiller)).get(url('/accueil-aeroport'))).body.numeroVol).toBe(
      'AT 760',
    );
  });

  it('l’étudiant ne traite pas sa propre demande (sauf annulation) ; transitions interdites : 422', async () => {
    await demander('/logement', { ville: 'Lyon' });
    expect((await traiter('/logement', { statut: 'CONFIRMEE' }, etudiant)).status).toBe(403);
    await traiter('/logement', { statut: 'ANNULEE' });
    expect((await traiter('/logement', { statut: 'EN_COURS' })).status).toBe(422);
    expect((await traiter('/accueil-aeroport', { statut: 'EN_COURS' })).status).toBe(404); // pas de demande
    expect((await traiter('/logement', { statut: 'N_IMPORTE_QUOI' })).status).toBe(400);
  });

  it('demande impossible avant le choix de l’offre ou après le départ : 422', async () => {
    for (const statut of ['PROSPECT', 'CANDIDATURES_EN_COURS', 'PARTI', 'ARCHIVE'] as const) {
      await t.prisma.dossier.update({ where: { id: dossier.id }, data: { statut } });
      const reponse = await demander('/logement', { ville: 'Lyon' });
      expect(reponse.status, statut).toBe(422);
    }
  });

  it('droits d’accès : autre étudiant et conseiller non assigné refusés', async () => {
    for (const compte of [autreEtudiant, autreConseiller]) {
      expect((await demander('/logement', { ville: 'Lyon' }, compte)).status).toBe(403);
      expect((await demander('/accueil-aeroport', {}, compte)).status).toBe(403);
      expect((await traiter('/logement', { statut: 'EN_COURS' }, compte)).status).toBe(403);
      expect((await (await agent(compte)).get(url('/logement'))).status).toBe(403);
    }
    expect((await demander('/logement', { ville: '' })).status).toBe(400);
  });
});
