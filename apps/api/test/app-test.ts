// Monte l'API réelle (AppModule) sur la base de test. Seuls changent : la configuration, la file
// d'emails (remplacée par un faux qui garde les jobs) et les compteurs du limiteur (en mémoire).
import { Prisma } from '@campusinfo/db';
import type { JobEmail } from '@campusinfo/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.ts';
import { configurerApp } from '../src/app.ts';
import { CompteursMemoire, STOCKAGE_COMPTEURS } from '../src/auth/limiteur/compteurs.ts';
import { CONFIG, type Config } from '../src/config/config.ts';
import { PrismaService } from '../src/infra/prisma.service.ts';
import { STOCKAGE } from '../src/stockage/stockage.ts';
import { StockageMemoire } from './stockage-memoire.ts';
import { FILE_WHATSAPP, type FileWhatsapp } from '../src/notifications/file-whatsapp.ts';
import {
  SUPERVISION,
  type JobEnEchec,
  type Supervision,
} from '../src/supervision/supervision.service.ts';
import { FILE_RECUS, type FileRecus } from '../src/facturation/file-recus.ts';
import { FILE_EMAILS, type FileEmails } from '../src/notifications/file-emails.ts';
import { lireEnvTest } from './env.ts';

export class FauxFileEmails implements FileEmails {
  readonly jobs: { nom: string; job: JobEmail; contientJeton: boolean }[] = [];

  /** Simule une file indisponible. */
  echouer = false;

  async planifier(nom: string, job: JobEmail, options: { contientJeton?: boolean } = {}) {
    if (this.echouer) throw new Error('file indisponible');
    this.jobs.push({ nom, job, contientJeton: options.contientJeton ?? false });
  }

  /** Jeton du dernier email envoyé à cette adresse (lu dans le lien, après #jeton=). */
  dernierJeton(destinataire: string): string {
    const job = this.jobs.findLast((j) => j.job.destinataire === destinataire);
    const jeton = job?.job.texte.match(/#jeton=([\w-]+)/)?.[1];
    if (!jeton) throw new Error(`Aucun email avec jeton pour ${destinataire}`);
    return jeton;
  }

  vider(): void {
    this.jobs.length = 0;
  }
}

export class FauxFileRecus implements FileRecus {
  readonly paiements: string[] = [];
  echec = false;

  async planifier(paiementId: string) {
    if (this.echec) throw new Error('file indisponible');
    this.paiements.push(paiementId);
  }

  vider(): void {
    this.paiements.length = 0;
    this.echec = false;
  }
}

export class FauxWhatsapp implements FileWhatsapp {
  readonly messages: { destinataire: string; texte: string }[] = [];
  async planifier(job: { destinataire: string; texte: string }) {
    this.messages.push(job);
  }
}

export class FausseSupervision implements Supervision {
  echecs: JobEnEchec[] = [];
  relances: string[] = [];
  async jobsEnEchec() {
    return this.echecs;
  }
  async relancer(file: string, id: string) {
    this.relances.push(`${file}/${id}`);
  }
}

export interface AppTest {
  app: INestApplication;
  prisma: PrismaService;
  emails: FauxFileEmails;
  compteurs: CompteursMemoire;
  stockage: StockageMemoire;
  recus: FauxFileRecus;
  whatsapp: FauxWhatsapp;
  supervision: FausseSupervision;
}

export const demarrerAppTest = async (): Promise<AppTest> => {
  const { databaseUrl, redisUrl } = lireEnvTest();
  const config: Config = {
    NODE_ENV: 'test',
    API_PORT: 0,
    WEB_URL: 'http://localhost:3000',
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
    S3_ENDPOINT: 'http://localhost:9000',
    S3_REGION: 'us-east-1',
    S3_ACCESS_KEY: 'test',
    S3_SECRET_KEY: 'test',
    S3_BUCKET: 'test',
    S3_FORCE_PATH_STYLE: true,
    S3_CHIFFREMENT: false,
    WHATSAPP_ACTIVE: true,
    JWT_SECRET: 'secret-jwt-des-tests-d-integration-0123456789',
    API_TRUST_PROXY: 0,
  };
  const emails = new FauxFileEmails();
  const compteurs = new CompteursMemoire();
  const stockage = new StockageMemoire();
  const recus = new FauxFileRecus();
  const whatsapp = new FauxWhatsapp();
  const supervision = new FausseSupervision();

  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(config)
    .overrideProvider(FILE_EMAILS)
    .useValue(emails)
    .overrideProvider(STOCKAGE_COMPTEURS)
    .useValue(compteurs)
    .overrideProvider(FILE_WHATSAPP)
    .useValue(whatsapp)
    .overrideProvider(SUPERVISION)
    .useValue(supervision)
    .overrideProvider(FILE_RECUS)
    .useValue(recus)
    .overrideProvider(STOCKAGE)
    .useValue(stockage)
    .compile();
  const app = module.createNestApplication({ logger: ['error'] });
  configurerApp(app, config);
  await app.init();
  return {
    app,
    prisma: app.get(PrismaService),
    emails,
    compteurs,
    stockage,
    recus,
    whatsapp,
    supervision,
  };
};

export const viderBase = async (prisma: PrismaService): Promise<void> => {
  const tables = Object.values(Prisma.ModelName)
    .map((nom) => `"${nom}"`)
    .join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables} CASCADE`);
};
