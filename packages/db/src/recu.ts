import { Prisma, type PrismaClient } from './generated/prisma/client.ts';

const { Decimal } = Prisma;

type Client = PrismaClient | Prisma.TransactionClient;

/** Tout ce que contient le reçu d'un paiement, lu en base par le worker. */
export interface DonneesRecu {
  paiementId: string;
  dossierId: string;
  referenceDossier: string;
  numeroFacture: string;
  montant: string;
  devise: string;
  mode: 'ESPECES' | 'VIREMENT';
  referenceVirement: string | null;
  dateReception: Date;
  totalFacture: string;
  totalPaye: string;
  resteDu: string;
  lignes: { libelle: string; quantite: number; prixUnitaire: string }[];
  etudiant: { prenom: string; nom: string; email: string };
}

/** Charge les données du reçu d'un paiement ; null si le paiement n'existe pas. */
export const chargerDonneesRecu = async (
  client: Client,
  paiementId: string,
): Promise<DonneesRecu | null> => {
  const paiement = await client.paiement.findUnique({
    where: { id: paiementId },
    select: {
      id: true,
      montant: true,
      mode: true,
      referenceVirement: true,
      dateReception: true,
      facture: {
        select: {
          numero: true,
          devise: true,
          montantTotal: true,
          lignes: {
            orderBy: { id: 'asc' },
            select: {
              quantite: true,
              prixUnitaire: true,
              prestation: { select: { libelle: true } },
            },
          },
          paiements: { select: { id: true, montant: true } },
          dossier: {
            select: {
              id: true,
              reference: true,
              etudiant: {
                select: { utilisateur: { select: { prenom: true, nom: true, email: true } } },
              },
            },
          },
        },
      },
    },
  });
  if (!paiement) return null;
  const { facture } = paiement;
  // Total payé après ce paiement : lui et ceux enregistrés avant lui (identifiants UUID v7, triés par date).
  const totalPaye = facture.paiements
    .filter((p) => p.id <= paiement.id)
    .reduce((somme, p) => somme.plus(p.montant), new Decimal(0));
  return {
    paiementId: paiement.id,
    dossierId: facture.dossier.id,
    referenceDossier: facture.dossier.reference,
    numeroFacture: facture.numero,
    montant: paiement.montant.toFixed(2),
    devise: facture.devise,
    mode: paiement.mode,
    referenceVirement: paiement.referenceVirement,
    dateReception: paiement.dateReception,
    totalFacture: facture.montantTotal.toFixed(2),
    totalPaye: totalPaye.toFixed(2),
    resteDu: facture.montantTotal.minus(totalPaye).toFixed(2),
    lignes: facture.lignes.map((l) => ({
      libelle: l.prestation.libelle,
      quantite: l.quantite,
      prixUnitaire: l.prixUnitaire.toFixed(2),
    })),
    etudiant: facture.dossier.etudiant.utilisateur,
  };
};
