import path from 'node:path';
import { config as chargerEnv } from 'dotenv';
import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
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
