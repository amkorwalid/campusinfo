// Contrat de la file de jobs entre l'API (qui place les jobs) et le worker (qui les exécute).
// Emails, WhatsApp et PDF ne sont jamais envoyés pendant la requête HTTP : ils passent par ces files.

export const FILES = {
  EMAILS: 'emails',
  /** Tâches récurrentes (expiration des documents…), déclenchées par le worker lui-même. */
  PLANIFIEES: 'planifiees',
  /** Reçus PDF des paiements : générés par le worker, déposés dans le stockage, envoyés par email. */
  RECUS: 'recus',
  /** Messages WhatsApp : envoyés seulement si WHATSAPP_ACTIVE (désactivé par défaut). */
  WHATSAPP: 'whatsapp',
} as const;

export const TACHES_PLANIFIEES = {
  EXPIRATION_DOCUMENTS: 'expirer-documents',
  /** Relances automatiques (acompte impayé, documents manquants) et rappels de tâches. */
  RELANCES: 'relances',
} as const;

export interface JobEmail {
  destinataire: string;
  sujet: string;
  texte: string;
}

export interface JobWhatsapp {
  destinataire: string;
  texte: string;
}

/** Reçu d'un paiement à générer. Seul l'identifiant voyage dans la file : le worker lit le reste en base. */
export interface JobRecu {
  paiementId: string;
}

/** Options BullMQ communes : nouvelles tentatives espacées, jobs en échec conservés pour être visibles. */
export const OPTIONS_JOB_PAR_DEFAUT = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 10_000 },
  removeOnComplete: { count: 1_000 },
  removeOnFail: false,
} as const;
