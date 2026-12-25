// Contrat de la file de jobs entre l'API (qui place les jobs) et le worker (qui les exécute).
// Emails, WhatsApp et PDF ne sont jamais envoyés pendant la requête HTTP : ils passent par ces files.

export const FILES = {
  EMAILS: 'emails',
  /** Tâches récurrentes (expiration des documents…), déclenchées par le worker lui-même. */
  PLANIFIEES: 'planifiees',
} as const;

export const TACHES_PLANIFIEES = {
  EXPIRATION_DOCUMENTS: 'expirer-documents',
} as const;

export interface JobEmail {
  destinataire: string;
  sujet: string;
  texte: string;
}

/** Options BullMQ communes : nouvelles tentatives espacées, jobs en échec conservés pour être visibles. */
export const OPTIONS_JOB_PAR_DEFAUT = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 10_000 },
  removeOnComplete: { count: 1_000 },
  removeOnFail: false,
} as const;
