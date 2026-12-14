import type { DonneesRecu } from '@campusinfo/db';
import { genererRecuPdf } from './pdf.ts';

export interface DependancesRecu {
  charger(paiementId: string): Promise<DonneesRecu | null>;
  deposer(cle: string, pdf: Buffer): Promise<void>;
  enregistrerCle(paiementId: string, cle: string): Promise<void>;
  envoyer(email: {
    destinataire: string;
    sujet: string;
    texte: string;
    pdf: Buffer;
    nomFichier: string;
  }): Promise<void>;
}

/**
 * Job « reçu » : génère le PDF, le dépose dans le stockage (clé interne), l'enregistre sur le paiement,
 * puis l'envoie par email. Idempotent : un nouvel essai réécrit la même clé. Une erreur fait échouer
 * le job, que BullMQ retente.
 */
export const traiterRecu = async (
  dep: DependancesRecu,
  paiementId: string,
): Promise<{ cle: string }> => {
  const donnees = await dep.charger(paiementId);
  if (!donnees) throw new Error('Paiement introuvable'); // pas de donnée personnelle dans le message
  const pdf = genererRecuPdf(donnees);
  const cle = `dossiers/${donnees.dossierId}/recus/${paiementId}.pdf`;
  await dep.deposer(cle, pdf);
  await dep.enregistrerCle(paiementId, cle);
  await dep.envoyer({
    destinataire: donnees.etudiant.email,
    sujet: `Campus Info — reçu de paiement (${donnees.referenceDossier})`,
    texte:
      `Bonjour ${donnees.etudiant.prenom},\n\nNous avons bien reçu votre paiement de ${donnees.montant} ${donnees.devise} ` +
      `pour la facture ${donnees.numeroFacture}. Votre reçu est joint à ce message.\n\nL'équipe Campus Info`,
    pdf,
    nomFichier: `recu-${donnees.numeroFacture}.pdf`,
  });
  return { cle };
};
