import path from 'node:path';
import { config as chargerEnv } from 'dotenv';
import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_FORCE_PATH_STYLE: z.stringbool().default(false),
  S3_CHIFFREMENT: z.stringbool().default(true),
  WEB_URL: z.url(),
  WHATSAPP_ACTIVE: z.stringbool().default(false),
  WHATSAPP_API_URL: z.url().optional(),
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_ID: z.string().optional(),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  SMTP_FROM: z.string().min(1),
});

export type Config = z.infer<typeof schema>;

/** Lit la .env racine puis valide les variables ; les erreurs nomment les variables, jamais leurs valeurs. */
export const chargerConfig = (): Config => {
  chargerEnv({ path: path.resolve(import.meta.dirname, '../../../.env'), quiet: true });
  const resultat = schema.safeParse(process.env);
  if (!resultat.success) {
    const variables = resultat.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Configuration invalide ou incomplète : ${variables} (voir .env.example)`);
  }
  return resultat.data;
};
