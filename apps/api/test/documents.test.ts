// Phase 3 : checklist, envoi de fichiers, versions, URL signée, validation et passage automatique du dossier.
import { randomUUID } from 'node:crypto';
import { TAILLE_MAX_DOCUMENT_OCTETS } from '@campusinfo/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type AppTest, demarrerAppTest, viderBase } from './app-test.ts';
import { creerDossier, creerUtilisateur, seConnecter } from './fixtures.ts';

let t: AppTest;
beforeAll(async () => {
  t = await demarrerAppTest();
});
afterAll(() => t.app.close());

const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(32),
]);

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
let pays: { id: string };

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
  pays = await t.prisma.pays.create({ data: { code: 'FR', nom: 'France' } });
  await t.prisma.documentRequis.createMany({
    data: [
      { paysId: pays.id, type: 'PASSEPORT', obligatoire: true },
      { paysId: pays.id, type: 'RELEVE_BANCAIRE', obligatoire: true, validiteJours: 90 },
      { paysId: pays.id, type: 'CV', obligatoire: false },
    ],
  });
  dossier = await creerDossier(t.prisma, etudiant.id, conseiller.id, 'DOCUMENTS_EN_COLLECTE');
});

const agent = (compte: Compte) => seConnecter(t.app, compte.email);
const url = (chemin = '') => `/api/dossiers/${dossier.id}${chemin}`;

const definirDestination = async () =>
  (await agent(etudiant)).put(url('/destination')).send({ paysId: pays.id });

const envoyer = async (
  compte: Compte,
  type: string,
  contenu: Buffer = PDF,
  nom = 'mon-passeport.pdf',
  mime = 'application/pdf',
) =>
  (await agent(compte))
    .post(url('/documents'))
    .field('type', type)
    .attach('fichier', contenu, { filename: nom, contentType: mime });

interface Liste {
  destination: { code: string } | null;
  documents: {
    id: string;
    type: string;
    statut: string;
    version: number;
    motifRejet: string | null;
    dateExpiration: string | null;
    anciennesVersions: { id: string; version: number; statut: string }[];
  }[];
}

const liste = async (compte: Compte = etudiant) =>
  (await (await agent(compte)).get(url('/documents'))).body as Liste;

const parType = async (type: string) => {
  const document = (await liste()).documents.find((d) => d.type === type);
  if (!document) throw new Error(`Pas de document ${type}`);
  return document;
};

const decider = async (documentId: string, corps: object, compte: Compte = conseiller) =>
  (await agent(compte)).patch(url(`/documents/${documentId}`)).send(corps);

describe('destination et checklist', () => {
  it('génère une ligne EN_ATTENTE par document requis du pays', async () => {
    expect((await liste()).documents).toEqual([]);
    const reponse = await definirDestination();
    expect(reponse.status).toBe(200);
    expect(reponse.body.destination).toMatchObject({ code: 'FR' });
    const lignes = (reponse.body as Liste).documents.map((d) => [d.type, d.statut, d.version]);
    expect(lignes).toEqual([
      ['PASSEPORT', 'EN_ATTENTE', 0],
      ['RELEVE_BANCAIRE', 'EN_ATTENTE', 0],
      ['CV', 'EN_ATTENTE', 0],
    ]);
    expect(reponse.body.documents[1].documentRequis).toMatchObject({
      obligatoire: true,
      validiteJours: 90,
    });
  });

  it('est idempotente', async () => {
    await definirDestination();
    await definirDestination();
    expect(await t.prisma.document.count()).toBe(3);
  });

  it('un changement de destination garde les envois et supprime les lignes vides inutiles', async () => {
    const canada = await t.prisma.pays.create({ data: { code: 'CA', nom: 'Canada' } });
    await t.prisma.documentRequis.createMany({
      data: [
        { paysId: canada.id, type: 'PASSEPORT' },
        { paysId: canada.id, type: 'LETTRE_MOTIVATION' },
      ],
    });
    await definirDestination();
    await envoyer(etudiant, 'PASSEPORT');

    const reponse = await (
      await agent(etudiant)
    )
      .put(url('/destination'))
      .send({ paysId: canada.id });
    expect(reponse.status).toBe(200);
    const types = (reponse.body as Liste).documents.map((d) => d.type).sort();
    expect(types).toEqual(['LETTRE_MOTIVATION', 'PASSEPORT']);
    const passeport = (reponse.body as Liste).documents.find((d) => d.type === 'PASSEPORT');
    expect(passeport).toMatchObject({ statut: 'SOUMIS', version: 1 });
    const requisCanada = await t.prisma.documentRequis.findFirstOrThrow({
      where: { paysId: canada.id, type: 'PASSEPORT' },
    });
    expect(
      (await t.prisma.document.findUniqueOrThrow({ where: { id: passeport!.id } }))
        .documentRequisId,
    ).toBe(requisCanada.id);
  });

  it('pays inconnu : 422', async () => {
    const reponse = await (
      await agent(etudiant)
    )
      .put(url('/destination'))
      .send({ paysId: randomUUID() });
    expect(reponse.status).toBe(422);
  });

  it('un autre étudiant ne peut pas fixer la destination : 403', async () => {
    const reponse = await (
      await agent(autreEtudiant)
    )
      .put(url('/destination'))
      .send({ paysId: pays.id });
    expect(reponse.status).toBe(403);
  });
});

describe('envoi d’un fichier', () => {
  beforeEach(async () => {
    await definirDestination();
  });

  it('crée la version 1 SOUMIS ; le fichier est stocké sous une clé interne ; la clé n’est jamais renvoyée', async () => {
    const reponse = await envoyer(etudiant, 'PASSEPORT', PDF, 'Passeport-Ahmed-Benali.pdf');
    expect(reponse.status).toBe(201);
    expect(reponse.body).toMatchObject({ type: 'PASSEPORT', statut: 'SOUMIS', version: 1 });
    expect(reponse.body.anciennesVersions).toHaveLength(1); // la ligne de checklist (version 0)

    const [cle, objet] = [...t.stockage.objets.entries()][0]!;
    expect(cle).toMatch(new RegExp(`^dossiers/${dossier.id}/documents/[0-9a-f-]{36}\\.pdf$`));
    expect(cle).not.toContain('Ahmed');
    expect(objet.typeMime).toBe('application/pdf');
    expect(objet.contenu.equals(PDF)).toBe(true);

    const enBase = await t.prisma.document.findUniqueOrThrow({ where: { id: reponse.body.id } });
    expect(enBase.cheminStockage).toBe(cle);
    expect(enBase.dateUpload).not.toBeNull();

    // Jamais la clé ni une URL dans les réponses.
    const brut = JSON.stringify([reponse.body, await liste()]);
    expect(brut).not.toContain(cle);
    expect(brut).not.toContain('cheminStockage');
    expect(brut).not.toContain('http');
  });

  it('accepte JPEG et PNG, et plusieurs documents AUTRE', async () => {
    const photo = await envoyer(etudiant, 'PHOTO_IDENTITE', PNG, 'photo.png', 'image/png');
    expect(photo.status).toBe(201);
    const a = await envoyer(etudiant, 'AUTRE', PDF);
    const b = await envoyer(etudiant, 'AUTRE', PDF);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body.id).not.toBe(b.body.id);
    expect((await liste()).documents.filter((d) => d.type === 'AUTRE')).toHaveLength(2);
  });

  it('refuse un fichier dont le contenu n’est pas PDF/JPEG/PNG, même nommé .pdf avec le bon Content-Type : 415', async () => {
    const faux = [
      Buffer.from('MZ\x90\x00\x03 programme windows'),
      Buffer.from('<html><script>alert(1)</script></html>'),
      Buffer.from('#!/bin/sh\nrm -rf /'),
    ];
    for (const contenu of faux) {
      const reponse = await envoyer(etudiant, 'PASSEPORT', contenu, 'passeport.pdf');
      expect(reponse.status).toBe(415);
      expect(reponse.body.code).toBe('TYPE_FICHIER_INVALIDE');
    }
    expect(t.stockage.objets.size).toBe(0);
    expect((await parType('PASSEPORT')).statut).toBe('EN_ATTENTE');
  });

  it('refuse un fichier trop gros : 413', async () => {
    const gros = Buffer.concat([PDF, Buffer.alloc(TAILLE_MAX_DOCUMENT_OCTETS)]);
    const reponse = await envoyer(etudiant, 'PASSEPORT', gros);
    expect(reponse.status).toBe(413);
    expect(reponse.body.code).toBe('FICHIER_TROP_GRAND');
    expect(t.stockage.objets.size).toBe(0);
  });

  it('accepte un fichier à la taille maximale exacte', async () => {
    const limite = Buffer.concat([PDF, Buffer.alloc(TAILLE_MAX_DOCUMENT_OCTETS - PDF.length)]);
    expect((await envoyer(etudiant, 'PASSEPORT', limite)).status).toBe(201);
  });

  it('fichier manquant, vide ou type inconnu : 400', async () => {
    const a = await agent(etudiant);
    expect((await a.post(url('/documents')).field('type', 'PASSEPORT')).status).toBe(400);
    expect((await a.post(url('/documents')).send({ type: 'PASSEPORT' })).status).toBe(400);
    expect((await envoyer(etudiant, 'PASSEPORT', Buffer.alloc(0))).status).toBe(400);
    expect((await envoyer(etudiant, 'NIMPORTE')).status).toBe(400);
  });

  it('stockage indisponible : 500 sans document créé', async () => {
    t.stockage.echecDepot = true;
    expect((await envoyer(etudiant, 'PASSEPORT')).status).toBe(500);
    expect((await parType('PASSEPORT')).statut).toBe('EN_ATTENTE');
  });

  it('dossier clos, annulé, suspendu ou refusé : 422, et aucun fichier orphelin dans le stockage', async () => {
    for (const statut of ['ANNULE', 'SUSPENDU', 'REFUSE', 'ARCHIVE'] as const) {
      await t.prisma.dossier.update({ where: { id: dossier.id }, data: { statut } });
      const reponse = await envoyer(etudiant, 'PASSEPORT');
      expect(reponse.status, statut).toBe(422);
      expect(reponse.body.code).toBe('DOSSIER_CLOS');
    }
    expect(t.stockage.objets.size).toBe(0);
  });

  it('prévient le conseiller assigné par email via la file, pas pendant la requête', async () => {
    await envoyer(etudiant, 'PASSEPORT');
    const job = t.emails.jobs.find((j) => j.nom === 'document-soumis');
    expect(job?.job.destinataire).toBe(conseiller.email);
    expect(job?.job.texte).not.toContain('mon-passeport');
  });

  it('un autre étudiant ou un conseiller non assigné ne peut pas envoyer : 403', async () => {
    expect((await envoyer(autreEtudiant, 'PASSEPORT')).status).toBe(403);
    expect((await envoyer(autreConseiller, 'PASSEPORT')).status).toBe(403);
    expect(t.stockage.objets.size).toBe(0);
  });
});

describe('versions', () => {
  beforeEach(async () => {
    await definirDestination();
  });

  it('refus puis nouvel envoi : version 2, la version 1 reste REJETE avec son motif et son fichier', async () => {
    const v1 = (await envoyer(etudiant, 'PASSEPORT')).body;
    expect((await decider(v1.id, { statut: 'REJETE', motif: 'Photo floue' })).status).toBe(200);
    const v2 = await envoyer(etudiant, 'PASSEPORT', PNG);
    expect(v2.status).toBe(201);
    expect(v2.body).toMatchObject({ version: 2, statut: 'SOUMIS' });

    const passeport = await parType('PASSEPORT');
    expect(passeport.id).toBe(v2.body.id);
    expect(passeport.anciennesVersions.map((v) => [v.version, v.statut])).toEqual([
      [1, 'REJETE'],
      [0, 'EN_ATTENTE'],
    ]);
    expect(t.stockage.objets.size).toBe(2); // les deux fichiers sont conservés
    const ancienne = await t.prisma.document.findUniqueOrThrow({ where: { id: v1.id } });
    expect(ancienne.motifRejet).toBe('Photo floue');
  });

  it('refuse un nouvel envoi tant que le document est SOUMIS ou VALIDE : 422', async () => {
    const v1 = (await envoyer(etudiant, 'PASSEPORT')).body;
    expect((await envoyer(etudiant, 'PASSEPORT')).status).toBe(422);
    await decider(v1.id, { statut: 'VALIDE' });
    expect((await envoyer(etudiant, 'PASSEPORT')).status).toBe(422);
    expect(t.stockage.objets.size).toBe(1);
  });

  it('document validé : le conseiller demande une nouvelle version, l’étudiant l’envoie', async () => {
    const v1 = (await envoyer(etudiant, 'PASSEPORT')).body;
    await decider(v1.id, { statut: 'VALIDE', dateExpiration: '2099-01-01' });

    const nouvelleVersion = url(`/documents/${v1.id}/nouvelle-version`);
    expect((await (await agent(etudiant)).post(nouvelleVersion).send({})).status).toBe(403);
    const demande = await (
      await agent(conseiller)
    )
      .post(nouvelleVersion)
      .send({ motif: 'Renouvelé' });
    expect(demande.status).toBe(201);
    expect(demande.body).toMatchObject({ statut: 'EN_ATTENTE', version: 2 });
    // La version validée reste consultable.
    expect((await (await agent(etudiant)).get(url(`/documents/${v1.id}/lien`))).status).toBe(200);
    const prevenu = t.emails.jobs.some(
      (j) => j.nom === 'document-decision' && j.job.destinataire === etudiant.email,
    );
    expect(prevenu).toBe(true);

    expect((await envoyer(etudiant, 'PASSEPORT')).body).toMatchObject({
      version: 3,
      statut: 'SOUMIS',
    });
    // On ne redemande pas un document qui n'est plus la dernière version.
    expect((await (await agent(conseiller)).post(nouvelleVersion).send({})).status).toBe(422);
  });
});

describe('consultation par URL signée', () => {
  let document: { id: string };
  beforeEach(async () => {
    await definirDestination();
    document = (await envoyer(etudiant, 'PASSEPORT')).body;
  });

  it('renvoie une URL signée de 5 minutes et journalise chaque consultation', async () => {
    for (const compte of [etudiant, conseiller, admin]) {
      const reponse = await (await agent(compte)).get(url(`/documents/${document.id}/lien`));
      expect(reponse.status).toBe(200);
      expect(reponse.body.expireDansSecondes).toBe(300);
      expect(new URL(reponse.body.url).searchParams.get('X-Amz-Expires')).toBe('300');
    }
    expect(t.stockage.durees).toEqual([300, 300, 300]);

    const audit = await t.prisma.journalAudit.findMany({
      where: { action: 'DOCUMENT_CONSULTE', entiteId: document.id },
    });
    expect(audit.map((a) => a.acteurId).sort()).toEqual(
      [etudiant.id, conseiller.id, admin.id].sort(),
    );
  });

  it('aucun accès sans droit sur le dossier : 401, 403, et pas de journal', async () => {
    const chemin = url(`/documents/${document.id}/lien`);
    expect((await request(t.app.getHttpServer()).get(chemin)).status).toBe(401);
    for (const compte of [autreEtudiant, autreConseiller]) {
      expect((await (await agent(compte)).get(chemin)).status).toBe(403);
      expect((await (await agent(compte)).get(url('/documents'))).status).toBe(403);
    }
    expect(await t.prisma.journalAudit.count()).toBe(0);
    expect(t.stockage.durees).toHaveLength(0);
  });

  it('un document d’un autre dossier ne s’ouvre pas par ce dossier : 404', async () => {
    const dossierB = await creerDossier(t.prisma, autreEtudiant.id, conseiller.id);
    const docB = await t.prisma.document.create({
      data: {
        type: 'CV',
        statut: 'SOUMIS',
        cheminStockage: 'dossiers/b/x.pdf',
        version: 1,
        dossierId: dossierB.id,
      },
    });
    t.stockage.objets.set('dossiers/b/x.pdf', { contenu: PDF, typeMime: 'application/pdf' });
    const reponse = await (await agent(etudiant)).get(url(`/documents/${docB.id}/lien`));
    expect(reponse.status).toBe(404);
    expect((await decider(docB.id, { statut: 'VALIDE' })).status).toBe(404);
  });

  it('ligne de checklist sans fichier, identifiant inconnu ou mal formé : 404', async () => {
    const vide = await parType('RELEVE_BANCAIRE');
    const a = await agent(etudiant);
    expect((await a.get(url(`/documents/${vide.id}/lien`))).status).toBe(404);
    expect((await a.get(url(`/documents/${randomUUID()}/lien`))).status).toBe(404);
    expect((await a.get(url('/documents/abc/lien'))).status).toBe(404);
  });

  it('aucune route ne sert le contenu du fichier', async () => {
    const a = await agent(etudiant);
    for (const chemin of ['', '/fichier', '/contenu']) {
      expect((await a.get(url(`/documents/${document.id}${chemin}`))).status).toBe(404);
    }
  });
});

describe('décision du conseiller', () => {
  let passeport: { id: string };
  beforeEach(async () => {
    await definirDestination();
    passeport = (await envoyer(etudiant, 'PASSEPORT')).body;
  });

  it('réservée au conseiller assigné et à l’administrateur : étudiant et autre conseiller reçoivent 403', async () => {
    expect((await decider(passeport.id, { statut: 'VALIDE' }, etudiant)).status).toBe(403);
    expect((await decider(passeport.id, { statut: 'VALIDE' }, autreConseiller)).status).toBe(403);
    expect((await decider(passeport.id, { statut: 'VALIDE' }, conseiller)).status).toBe(200);
  });

  it('administrateur : peut décider sur n’importe quel dossier', async () => {
    const reponse = await decider(passeport.id, { statut: 'REJETE', motif: 'Illisible' }, admin);
    expect(reponse.status).toBe(200);
  });

  it('refus sans motif : 422 MOTIF_REQUIS, rien ne change', async () => {
    for (const corps of [{ statut: 'REJETE' }, { statut: 'REJETE', motif: '   ' }]) {
      const reponse = await decider(passeport.id, corps);
      expect(reponse.status).toBe(422);
      expect(reponse.body.code).toBe('MOTIF_REQUIS');
    }
    expect((await parType('PASSEPORT')).statut).toBe('SOUMIS');
  });

  it('refus avec motif : l’étudiant le voit et reçoit un email', async () => {
    const reponse = await decider(passeport.id, {
      statut: 'REJETE',
      motif: 'Page photo manquante',
    });
    expect(reponse.body).toMatchObject({ statut: 'REJETE', motifRejet: 'Page photo manquante' });
    expect((await parType('PASSEPORT')).motifRejet).toBe('Page photo manquante');
    const job = t.emails.jobs.find((j) => j.nom === 'document-decision');
    expect(job?.job.destinataire).toBe(etudiant.email);
    expect(job?.job.texte).toContain('Page photo manquante');
  });

  it('valide, journalise la décision, et ne revalide pas', async () => {
    const reponse = await decider(passeport.id, { statut: 'VALIDE' });
    expect(reponse.body).toMatchObject({ statut: 'VALIDE', motifRejet: null });
    const decisions = await t.prisma.journalAudit.count({
      where: { action: 'DOCUMENT_VALIDE', entiteId: passeport.id },
    });
    expect(decisions).toBe(1);
    const encore = await decider(passeport.id, { statut: 'VALIDE' });
    expect(encore.status).toBe(422);
    expect(encore.body.code).toBe('TRANSITION_INTERDITE');
    expect((await decider(passeport.id, { statut: 'REJETE', motif: 'x' })).status).toBe(422);
  });

  it('statut invalide : 400 ; ligne sans fichier : 422', async () => {
    expect((await decider(passeport.id, { statut: 'EXPIRE' })).status).toBe(400);
    const vide = await parType('RELEVE_BANCAIRE');
    expect((await decider(vide.id, { statut: 'VALIDE' })).status).toBe(422);
  });

  it('ne décide pas sur une version qui n’est plus la dernière : 422', async () => {
    await decider(passeport.id, { statut: 'REJETE', motif: 'Flou' });
    await envoyer(etudiant, 'PASSEPORT');
    expect((await decider(passeport.id, { statut: 'VALIDE' })).status).toBe(422);
  });

  it('date d’expiration : fournie, sinon envoi + validité du document requis, jamais dans le passé', async () => {
    const releve = (await envoyer(etudiant, 'RELEVE_BANCAIRE')).body;
    const valide = await decider(releve.id, { statut: 'VALIDE' });
    const attendue = new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10);
    expect(valide.body.dateExpiration?.slice(0, 10)).toBe(attendue);

    const passee = await decider(passeport.id, { statut: 'VALIDE', dateExpiration: '2000-01-01' });
    expect(passee.status).toBe(422);
    const ok = await decider(passeport.id, { statut: 'VALIDE', dateExpiration: '2099-06-30' });
    expect(ok.body.dateExpiration?.slice(0, 10)).toBe('2099-06-30');
  });

  it('un document sans durée de validité n’expire pas', async () => {
    const reponse = await decider(passeport.id, { statut: 'VALIDE' });
    expect(reponse.body.dateExpiration).toBeNull();
  });
});

describe('passage automatique à CANDIDATURES_EN_COURS', () => {
  const historique = () =>
    t.prisma.historiqueStatut.findMany({
      where: { dossierId: dossier.id },
      orderBy: { date: 'asc' },
    });
  const statutDossier = async () =>
    (await t.prisma.dossier.findUniqueOrThrow({ where: { id: dossier.id } })).statut;

  beforeEach(async () => {
    await definirDestination();
  });

  it('quand le dernier document obligatoire est validé, pas avant ; le document facultatif ne compte pas', async () => {
    const passeport = (await envoyer(etudiant, 'PASSEPORT')).body;
    const releve = (await envoyer(etudiant, 'RELEVE_BANCAIRE')).body;
    await envoyer(etudiant, 'CV');

    await decider(passeport.id, { statut: 'VALIDE' });
    expect(await statutDossier()).toBe('DOCUMENTS_EN_COLLECTE');
    expect(await historique()).toHaveLength(0);

    await decider(releve.id, { statut: 'VALIDE' });
    expect(await statutDossier()).toBe('CANDIDATURES_EN_COURS');
    const [ligne] = await historique();
    expect(ligne).toMatchObject({
      ancien: 'DOCUMENTS_EN_COLLECTE',
      nouveau: 'CANDIDATURES_EN_COURS',
      auteurId: conseiller.id,
    });
  });

  it('un document refusé ou en attente bloque le passage', async () => {
    const passeport = (await envoyer(etudiant, 'PASSEPORT')).body;
    const releve = (await envoyer(etudiant, 'RELEVE_BANCAIRE')).body;
    await decider(passeport.id, { statut: 'VALIDE' });
    await decider(releve.id, { statut: 'REJETE', motif: 'Trop ancien' });
    expect(await statutDossier()).toBe('DOCUMENTS_EN_COLLECTE');
  });

  it('une nouvelle version demandée sur un document validé bloque le passage jusqu’à sa validation', async () => {
    const passeport = (await envoyer(etudiant, 'PASSEPORT')).body;
    await decider(passeport.id, { statut: 'VALIDE' });
    await (
      await agent(conseiller)
    )
      .post(url(`/documents/${passeport.id}/nouvelle-version`))
      .send({});
    const releve = (await envoyer(etudiant, 'RELEVE_BANCAIRE')).body;
    await decider(releve.id, { statut: 'VALIDE' });
    expect(await statutDossier()).toBe('DOCUMENTS_EN_COLLECTE');
  });

  it('ne déplace pas un dossier qui n’est pas en collecte de documents', async () => {
    await t.prisma.dossier.update({
      where: { id: dossier.id },
      data: { statut: 'ATTENTE_ACOMPTE' },
    });
    const passeport = (await envoyer(etudiant, 'PASSEPORT')).body;
    const releve = (await envoyer(etudiant, 'RELEVE_BANCAIRE')).body;
    await decider(passeport.id, { statut: 'VALIDE' });
    await decider(releve.id, { statut: 'VALIDE' });
    expect(await statutDossier()).toBe('ATTENTE_ACOMPTE');
  });

  it('sans destination, il n’y a pas de liste de documents requis : pas de passage automatique', async () => {
    const autre = await creerUtilisateur(t.prisma, 'ETUDIANT');
    const d = await creerDossier(t.prisma, autre.id, conseiller.id, 'DOCUMENTS_EN_COLLECTE');
    const doc = await t.prisma.document.create({
      data: {
        type: 'AUTRE',
        statut: 'SOUMIS',
        cheminStockage: 'dossiers/x.pdf',
        version: 1,
        dossierId: d.id,
      },
    });
    const reponse = await (
      await agent(conseiller)
    )
      .patch(`/api/dossiers/${d.id}/documents/${doc.id}`)
      .send({ statut: 'VALIDE' });
    expect(reponse.status).toBe(200);
    const apres = await t.prisma.dossier.findUniqueOrThrow({ where: { id: d.id } });
    expect(apres.statut).toBe('DOCUMENTS_EN_COLLECTE');
  });
});
