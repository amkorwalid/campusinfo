import type { Relance } from '@campusinfo/db';
import type { JobEmail } from '@campusinfo/shared';

export interface DependancesRelances {
  trouver(maintenant: Date): Promise<Relance[]>;
  /** Écrit la notification dans l'application et renvoie l'adresse email du destinataire (null : compte inactif). */
  enregistrer(relance: Relance): Promise<{ email: string; prenom: string } | null>;
  planifierEmail(job: JobEmail): Promise<void>;
  urlWeb: string;
}

/**
 * Relances et rappels quotidiens : notification dans l'application, puis email via la file (jamais
 * envoyé directement ici : une panne SMTP ne bloque pas la tâche, la file retente).
 */
export const envoyerRelances = async (
  dep: DependancesRelances,
  maintenant = new Date(),
): Promise<{ envoyees: number }> => {
  const relances = await dep.trouver(maintenant);
  let envoyees = 0;
  for (const r of relances) {
    const destinataire = await dep.enregistrer(r);
    if (!destinataire) continue;
    await dep.planifierEmail({
      destinataire: destinataire.email,
      sujet: r.sujet,
      texte: `Bonjour ${destinataire.prenom},\n\n${r.message}\n\n${dep.urlWeb}${r.lien}\n\nL'équipe Campus Info`,
    });
    envoyees += 1;
  }
  return { envoyees };
};
