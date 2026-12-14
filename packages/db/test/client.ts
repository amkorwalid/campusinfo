// Client Prisma des tests d'intégration, branché sur la base de test préparée par global-setup.
import path from 'node:path';
import { config } from 'dotenv';
import { createPrismaClient, Prisma, type PrismaClient } from '../src/index.ts';

export const creerClientTest = (): PrismaClient => {
  config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error('DATABASE_URL_TEST manquant');
  return createPrismaClient(url);
};

export const viderBase = async (prisma: PrismaClient): Promise<void> => {
  const tables = Object.values(Prisma.ModelName)
    .map((nom) => `"${nom}"`)
    .join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables} CASCADE`);
};
