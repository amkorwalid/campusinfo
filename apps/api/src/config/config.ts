import { z } from 'zod';

// Variables d'environnement de l'API, validées au démarrage : l'API refuse de démarrer si l'une manque.
// Les messages d'erreur citent les noms des variables, jamais leurs valeurs.
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(3001),
  WEB_URL: z.url(),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  S3_ENDPOINT: z.url(),
  // Adresse du stockage vue par le navigateur, pour les URL signées. Utile seulement quand l'API
  // joint le stockage par un nom interne (conteneurs : http://storage:9000). Vide : S3_ENDPOINT.
  S3_PUBLIC_ENDPOINT: z.preprocess((v) => (v === '' ? undefined : v), z.url().optional()),
  S3_REGION: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_FORCE_PATH_STYLE: z.stringbool().default(false),
  // Chiffrement au repos des fichiers (SSE-S3), demandé à chaque dépôt. À ne désactiver qu'en local.
  S3_CHIFFREMENT: z.stringbool().default(true),
  // Signe les jetons d'accès (JWT HS256) : au moins 32 caractères aléatoires, propre à chaque environnement.
  JWT_SECRET: z.string().min(32),
  // Nombre de reverse proxys devant l'API (Nginx en production : 1), pour lire la vraie IP du client.
  API_TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Coordonnées bancaires de l'agence, affichées à l'étudiant pour son virement (RIB : question ouverte
  // avec l'agence, voir docs/ROADMAP.md). Vides : l'espace étudiant n'affiche pas de RIB.
  // WhatsApp Business : désactivé par défaut. Activé, le worker envoie les messages de la file « whatsapp ».
  WHATSAPP_ACTIVE: z.stringbool().default(false),
  AGENCE_TITULAIRE: z.string().optional(),
  AGENCE_BANQUE: z.string().optional(),
  AGENCE_RIB: z.string().optional(),
  AGENCE_IBAN: z.string().optional(),
  AGENCE_BIC: z.string().optional(),
});

export type Config = z.infer<typeof schema>;

export const CONFIG = Symbol('CONFIG');

export const chargerConfig = (env: NodeJS.ProcessEnv = process.env): Config => {
  const resultat = schema.safeParse(env);
  if (!resultat.success) {
    const variables = resultat.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Configuration invalide ou incomplète : ${variables} (voir .env.example)`);
  }
  return resultat.data;
};
