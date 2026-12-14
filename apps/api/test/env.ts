// Variables des tests d'intégration : .env racine en local, variables du job en CI.
import path from 'node:path';
import { config } from 'dotenv';

export const lireEnvTest = (): { databaseUrl: string; redisUrl: string } => {
  config({ path: path.resolve(import.meta.dirname, '../../../.env'), quiet: true });
  const databaseUrl = process.env.DATABASE_URL_TEST;
  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL_TEST manquant : copier .env.example en .env et lancer docker compose up -d',
    );
  }
  // Garde-fou : on ne vide jamais une base dont le nom ne finit pas par _test.
  const nomBase = new URL(databaseUrl).pathname.slice(1);
  if (!nomBase.endsWith('_test')) {
    throw new Error(`Refus d'utiliser la base « ${nomBase} » : son nom doit finir par _test`);
  }
  return { databaseUrl, redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379' };
};
