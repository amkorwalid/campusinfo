// Prépare la base de test : schéma vidé puis toutes les migrations appliquées.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { config } from 'dotenv';
import { Client } from 'pg';

export default async function setup(): Promise<void> {
  config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });
  const url = process.env.DATABASE_URL_TEST;
  if (!url) {
    throw new Error(
      'DATABASE_URL_TEST manquant : copier .env.example en .env et lancer docker compose up -d',
    );
  }
  // Garde-fou : on ne vide jamais une base dont le nom ne finit pas par _test.
  const nomBase = new URL(url).pathname.slice(1);
  if (!nomBase.endsWith('_test')) {
    throw new Error(`Refus de vider la base « ${nomBase} » : son nom doit finir par _test`);
  }

  const client = new Client({ connectionString: url });
  await client.connect();
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await client.end();

  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}
