// Worker : exécute en arrière-plan les jobs placés par l'API (emails pour l'instant ;
// WhatsApp, reçus PDF et relances dans les phases suivantes).
import { FILES, type JobEmail } from '@campusinfo/shared';
import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import nodemailer from 'nodemailer';
import { chargerConfig } from './config.ts';
import { traiterEmail } from './emails/traiter-email.ts';

const config = chargerConfig();

// BullMQ exige maxRetriesPerRequest: null pour les connexions bloquantes du worker.
const connexion = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });
const transport = nodemailer.createTransport({ host: config.SMTP_HOST, port: config.SMTP_PORT });

const workerEmails = new Worker<JobEmail>(
  FILES.EMAILS,
  (job) => traiterEmail({ transport, from: config.SMTP_FROM }, job.data),
  { connection: connexion, concurrency: 5 },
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
  connexion.disconnect();
  transport.close();
  process.exit(0);
};
process.once('SIGINT', arreter);
process.once('SIGTERM', arreter);
