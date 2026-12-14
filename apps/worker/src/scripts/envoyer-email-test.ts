// Place un email de test dans la file : avec le worker lancé, il apparaît dans Mailpit (http://localhost:8025).
// Usage : pnpm --filter @campusinfo/worker email:test
import { FILES, type JobEmail, OPTIONS_JOB_PAR_DEFAUT } from '@campusinfo/shared';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { chargerConfig } from '../config.ts';

const config = chargerConfig();
const connexion = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });
const file = new Queue<JobEmail>(FILES.EMAILS, {
  connection: connexion,
  defaultJobOptions: OPTIONS_JOB_PAR_DEFAUT,
});

const job = await file.add('email-test', {
  destinataire: 'test@example.test',
  sujet: 'Campus Info — email de test',
  texte: 'Si vous lisez ce message dans Mailpit, la file de jobs et le worker fonctionnent.',
});
console.warn(`Job email-test#${job.id} placé dans la file « ${FILES.EMAILS} »`);

await file.close();
connexion.disconnect();
