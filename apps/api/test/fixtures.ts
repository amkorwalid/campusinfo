// Données des tests d'intégration : comptes et dossiers créés directement en base.
import { hash } from '@node-rs/argon2';
import type { Role, StatutCompte, StatutDossier } from '@campusinfo/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/infra/prisma.service.ts';

export const MOT_DE_PASSE = 'mot-de-passe-de-test-solide';

// Argon2 est volontairement lent : une seule empreinte pour tous les comptes de test.
let empreinte: Promise<string> | undefined;
let n = 0;

export const creerUtilisateur = async (
  prisma: PrismaService,
  role: Role,
  statutCompte: StatutCompte = 'ACTIF',
) => {
  empreinte ??= hash(MOT_DE_PASSE);
  n += 1;
  return prisma.utilisateur.create({
    data: {
      prenom: `Prénom${n}`,
      nom: `Nom${n}`,
      email: `${role.toLowerCase()}${n}@example.test`,
      motDePasseHash: await empreinte,
      role,
      statutCompte,
      ...(role === 'ETUDIANT'
        ? { etudiant: { create: { consentementDonnees: new Date() } } }
        : { conseiller: { create: {} } }),
    },
  });
};

export const creerDossier = (
  prisma: PrismaService,
  etudiantId: string,
  conseillerId: string | null = null,
  statut: StatutDossier = 'PROSPECT',
) => {
  n += 1;
  return prisma.dossier.create({
    data: { reference: `TEST-${n}`, etudiantId, conseillerId, statut },
  });
};

/** Agent supertest connecté : il garde les cookies de session entre les requêtes. */
export const seConnecter = async (app: INestApplication, email: string) => {
  const agent = request.agent(app.getHttpServer());
  const reponse = await agent.post('/api/auth/connexion').send({ email, motDePasse: MOT_DE_PASSE });
  if (reponse.status !== 200) throw new Error(`Connexion de test refusée : ${reponse.status}`);
  return agent;
};

/** Valeur d'un cookie dans les en-têtes Set-Cookie d'une réponse. */
export const lireCookie = (enTetes: Record<string, unknown>, nom: string): string | undefined => {
  const cookies = (enTetes['set-cookie'] as string[] | undefined) ?? [];
  const ligne = cookies.find((c) => c.startsWith(`${nom}=`));
  return ligne?.slice(nom.length + 1).split(';')[0];
};
