// Worker : exécute en arrière-plan les jobs placés par l'API (emails pour l'instant ;
// WhatsApp, reçus PDF et relances dans les phases suivantes).
import { createPrismaClient } from '@campusinfo/db';
import { FILES, type JobEmail, TACHES_PLANIFIEES } from '@campusinfo/shared';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import nodemailer from 'nodemailer';
import { chargerConfig } from './config.ts';
import { traiterEmail } from './emails/traiter-email.ts';
import { traiterExpirationDocuments } from './planifie/expiration-documents.ts';

const config = chargerConfig();

// BullMQ exige maxRetriesPerRequest: null pour les connexions bloquantes du worker.
const connexion = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });
const prisma = createPrismaClient(config.DATABASE_URL);
const transport = nodemailer.createTransport({ host: config.SMTP_HOST, port: config.SMTP_PORT });

const workerEmails = new Worker<JobEmail>(
  FILES.EMAILS,
  (job) => traiterEmail({ transport, from: config.SMTP_FROM }, job.data),
  { connection: connexion, concurrency: 5 },
);

// Tâches récurrentes : le worker les déclare lui-même au démarrage (upsert : pas de doublon au redémarrage).
const filePlanifiee = new Queue(FILES.PLANIFIEES, { connection: connexion });
await filePlanifiee.upsertJobScheduler(
  TACHES_PLANIFIEES.EXPIRATION_DOCUMENTS,
  { pattern: '0 2 * * *' }, // chaque nuit à 02 h
  { name: TACHES_PLANIFIEES.EXPIRATION_DOCUMENTS },
);

const workerPlanifie = new Worker(
  FILES.PLANIFIEES,
  async (job) => {
    if (job.name === TACHES_PLANIFIEES.EXPIRATION_DOCUMENTS) {
      return traiterExpirationDocuments(prisma);
    }
    throw new Error(`Tâche planifiée inconnue : ${job.name}`);
  },
  { connection: connexion },
);
workerPlanifie.on('completed', (job, resultat) =>
  console.warn(`[worker] tâche ${job.name} terminée : ${JSON.stringify(resultat)}`),
);
workerPlanifie.on('failed', (job, erreur) =>
  console.error(`[worker] tâche ${job?.name} en échec : ${erreur.message}`),
);

// Journaux : identifiant et nom du job uniquement, jamais son contenu (données personnelles).
workerEmails.on('completed', (job) => console.warn(`[worker] job ${job.name}#${job.id} terminé`));
workerEmails.on('failed', (job, erreur) =>
  console.error(
    `[worker] job ${job?.name}#${job?.id} en échec (tentative ${job?.attemptsMade}) : ${erreur.message}`,
  ),
);
workerEmails.on('ready', () => console.warn(`[worker] à l'écoute de la file « ${FILES.EMAILS} »`));

const arreter = async () => {
  await workerEmails.close();
  await workerPlanifie.close();
  await filePlanifiee.close();
  await prisma.$disconnect();
  connexion.disconnect();
  transport.close();
  process.exit(0);
};
process.once('SIGINT', arreter);
process.once('SIGTERM', arreter);
