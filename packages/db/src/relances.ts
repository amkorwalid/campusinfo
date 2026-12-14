import type { Prisma, PrismaClient } from './generated/prisma/client.ts';

type Client = PrismaClient | Prisma.TransactionClient;

export interface Relance {
  utilisateurId: string;
  type: 'FACTURE' | 'DOCUMENT' | 'RAPPEL';
  message: string;
  sujet: string;
  lien: string;
}

const JOUR = 86_400_000;
export const DELAI_ACOMPTE_JOURS = 3;

/**
 * Relances automatiques du jour, sans celles déjà envoyées récemment (même message, même personne) :
 *  - acompte non réglé depuis 3 jours : l'étudiant, au plus une fois par semaine ;
 *  - documents requis manquants, refusés ou expirés pendant la collecte : l'étudiant, une fois par semaine ;
 *  - tâches échues ou en retard : le conseiller, une fois par jour.
 */
export const trouverRelances = async (
  client: Client,
  maintenant: Date = new Date(),
): Promise<Relance[]> => {
  const relances: Relance[] = [];

  const acomptes = await client.facture.findMany({
    where: {
      type: 'ACOMPTE',
      statut: { in: ['EMISE', 'PARTIELLEMENT_PAYEE'] },
      dateEmission: { lt: new Date(maintenant.getTime() - DELAI_ACOMPTE_JOURS * JOUR) },
      dossier: { statut: 'ATTENTE_ACOMPTE' },
    },
    select: { numero: true, dossier: { select: { etudiantId: true } } },
  });
  for (const f of acomptes) {
    relances.push({
      utilisateurId: f.dossier.etudiantId,
      type: 'FACTURE',
      message: `Rappel : votre facture d’acompte ${f.numero} n’est pas encore réglée. Votre dossier avance dès réception de l’acompte.`,
      sujet: 'Campus Info — acompte à régler',
      lien: '/etudiant/factures',
    });
  }

  const dossiers = await client.dossier.findMany({
    where: {
      statut: 'DOCUMENTS_EN_COLLECTE',
      documents: {
        some: {
          statut: { in: ['EN_ATTENTE', 'REJETE', 'EXPIRE'] },
          versionSuivante: null,
          documentRequis: { obligatoire: true },
        },
      },
    },
    select: { etudiantId: true },
  });
  for (const d of dossiers) {
    relances.push({
      utilisateurId: d.etudiantId,
      type: 'DOCUMENT',
      message:
        'Rappel : il manque des documents dans votre dossier. Envoyez-les depuis votre espace pour avancer.',
      sujet: 'Campus Info — documents manquants',
      lien: '/etudiant/documents',
    });
  }

  const aujourdhui = new Date(
    Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate()),
  );
  const taches = await client.tache.groupBy({
    by: ['conseillerId'],
    where: { terminee: false, echeance: { lte: aujourdhui } },
    _count: { _all: true },
  });
  for (const t of taches) {
    relances.push({
      utilisateurId: t.conseillerId,
      type: 'RAPPEL',
      message: `Vous avez ${t._count._all} tâche${t._count._all > 1 ? 's' : ''} à traiter aujourd’hui ou en retard.`,
      sujet: 'Campus Info — vos tâches du jour',
      lien: '/conseiller/taches',
    });
  }

  // Déjà envoyées récemment ? Les tâches : 1 jour ; les autres relances : 7 jours.
  const aEnvoyer: Relance[] = [];
  for (const r of relances) {
    const delai = r.type === 'RAPPEL' ? 1 : 7;
    const deja = await client.notification.findFirst({
      where: {
        utilisateurId: r.utilisateurId,
        message: r.message,
        dateCreation: { gt: new Date(maintenant.getTime() - (delai * JOUR - 3_600_000)) },
      },
      select: { id: true },
    });
    if (!deja) aEnvoyer.push(r);
  }
  return aEnvoyer;
};
