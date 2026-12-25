// Worker : exécute en arrière-plan les jobs placés par l'API (emails pour l'instant ;
// WhatsApp, reçus PDF et relances dans les phases suivantes).
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { chargerDonneesRecu, createPrismaClient, trouverRelances } from '@campusinfo/db';
import {
  FILES,
  type JobEmail,
  type JobRecu,
  type JobWhatsapp,
  OPTIONS_JOB_PAR_DEFAUT,
  TACHES_PLANIFIEES,
} from '@campusinfo/shared';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import nodemailer from 'nodemailer';
import { chargerConfig } from './config.ts';
import { traiterEmail } from './emails/traiter-email.ts';
import { envoyerRelances } from './notifications/relances.ts';
import { envoyerWhatsapp } from './whatsapp/envoyer.ts';
import { traiterRecu } from './recus/generer-recu.ts';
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

const s3 = new S3Client({
  endpoint: config.S3_ENDPOINT,
  region: config.S3_REGION,
  forcePathStyle: config.S3_FORCE_PATH_STYLE,
  credentials: { accessKeyId: config.S3_ACCESS_KEY, secretAccessKey: config.S3_SECRET_KEY },
});

const workerRecus = new Worker<JobRecu>(
  FILES.RECUS,
  (job) =>
    traiterRecu(
      {
        charger: (id) => chargerDonneesRecu(prisma, id),
        deposer: async (cle, pdf) => {
          await s3.send(
            new PutObjectCommand({
              Bucket: config.S3_BUCKET,
              Key: cle,
              Body: pdf,
              ContentType: 'application/pdf',
              ...(config.S3_CHIFFREMENT ? { ServerSideEncryption: 'AES256' as const } : {}),
            }),
          );
        },
        enregistrerCle: async (id, cle) => {
          await prisma.paiement.update({ where: { id }, data: { cheminRecu: cle } });
        },
        envoyer: async ({ destinataire, sujet, texte, pdf, nomFichier }) => {
          await transport.sendMail({
            from: config.SMTP_FROM,
            to: destinataire,
            subject: sujet,
            text: texte,
            attachments: [{ filename: nomFichier, content: pdf, contentType: 'application/pdf' }],
          });
        },
      },
      job.data.paiementId,
    ),
  { connection: connexion, concurrency: 2 },
);
workerRecus.on('failed', (job, erreur) =>
  console.error(
    `[worker] reçu ${job?.id} en échec (tentative ${job?.attemptsMade}) : ${erreur.message}`,
  ),
);

// Tâches récurrentes : le worker les déclare lui-même au démarrage (upsert : pas de doublon au redémarrage).
const filePlanifiee = new Queue(FILES.PLANIFIEES, { connection: connexion });
const fileEmails = new Queue<JobEmail>(FILES.EMAILS, {
  connection: connexion,
  defaultJobOptions: OPTIONS_JOB_PAR_DEFAUT,
});

const workerWhatsapp = new Worker<JobWhatsapp>(
  FILES.WHATSAPP,
  (job) =>
    envoyerWhatsapp(
      {
        active: config.WHATSAPP_ACTIVE,
        apiUrl: config.WHATSAPP_API_URL,
        jeton: config.WHATSAPP_TOKEN,
        numeroId: config.WHATSAPP_PHONE_ID,
      },
      job.data,
    ),
  { connection: connexion, concurrency: 2 },
);
workerWhatsapp.on('failed', (job, erreur) =>
  console.error(
    `[worker] whatsapp ${job?.id} en échec (tentative ${job?.attemptsMade}) : ${erreur.message}`,
  ),
);
await filePlanifiee.upsertJobScheduler(
  TACHES_PLANIFIEES.RELANCES,
  { pattern: '0 7 * * *' }, // chaque matin à 07 h
  { name: TACHES_PLANIFIEES.RELANCES },
);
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
    if (job.name === TACHES_PLANIFIEES.RELANCES) {
      return envoyerRelances({
        trouver: (maintenant) => trouverRelances(prisma, maintenant),
        enregistrer: async (relance) => {
          const utilisateur = await prisma.utilisateur.findUnique({
            where: { id: relance.utilisateurId },
            select: { email: true, prenom: true, statutCompte: true },
          });
          if (!utilisateur || utilisateur.statutCompte !== 'ACTIF') return null;
          await prisma.notification.create({
            data: {
              utilisateurId: relance.utilisateurId,
              type: 'RAPPEL',
              canal: 'APPLICATION',
              message: relance.message,
            },
          });
          return utilisateur;
        },
        planifierEmail: async (email) => {
          await fileEmails.add('relance', email);
        },
        urlWeb: config.WEB_URL,
      });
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
  await workerRecus.close();
  await workerWhatsapp.close();
  await fileEmails.close();
  s3.destroy();
  await filePlanifiee.close();
  await prisma.$disconnect();
  connexion.disconnect();
  transport.close();
  process.exit(0);
};
process.once('SIGINT', arreter);
process.once('SIGTERM', arreter);
