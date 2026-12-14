// Prépare la base de test : schéma vidé puis toutes les migrations de packages/db appliquées.
import { execFileSync } from 'node:child_process';
import { createPrismaClient } from '@campusinfo/db';
import { lireEnvTest } from './env.ts';

export default async function setup(): Promise<void> {
  const { databaseUrl } = lireEnvTest();
  const prisma = createPrismaClient(databaseUrl);
  try {
    await prisma.$executeRawUnsafe('DROP SCHEMA IF EXISTS public CASCADE');
    await prisma.$executeRawUnsafe('CREATE SCHEMA public');
  } finally {
    await prisma.$disconnect();
  }
  execFileSync('pnpm', ['--filter', '@campusinfo/db', 'exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}
