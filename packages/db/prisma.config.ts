import path from 'node:path';
import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Une seule .env, à la racine du monorepo. Les scripts tournent depuis packages/db.
config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Vide autorisé : `prisma generate` n'a pas besoin de base (CI, installation).
    url: process.env.DATABASE_URL ?? '',
  },
});
