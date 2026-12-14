import type { Prisma, TypeJeton } from '@campusinfo/db';
import { Injectable } from '@nestjs/common';
import { empreinte, genererJeton } from './jetons.ts';

const HEURE = 60 * 60 * 1000;

/** Durée de validité des jetons envoyés par email. */
export const VALIDITE_JETON_MS: Readonly<Record<TypeJeton, number>> = {
  ACTIVATION: 24 * HEURE,
  REINITIALISATION: HEURE,
  INVITATION: 72 * HEURE,
};

type Client = Prisma.TransactionClient;

/** Jetons à usage unique envoyés par email. Seule l'empreinte est en base. */
@Injectable()
export class JetonsCompte {
  /** Crée un jeton et invalide les jetons du même type encore valides : seul le dernier email marche. */
  async creer(client: Client, utilisateurId: string, type: TypeJeton): Promise<string> {
    const maintenant = new Date();
    await client.jetonCompte.updateMany({
      where: { utilisateurId, type, dateUtilisation: null },
      data: { dateUtilisation: maintenant },
    });
    const jeton = genererJeton();
    await client.jetonCompte.create({
      data: {
        utilisateurId,
        type,
        empreinte: empreinte(jeton),
        dateCreation: maintenant,
        dateExpiration: new Date(maintenant.getTime() + VALIDITE_JETON_MS[type]),
      },
    });
    return jeton;
  }

  /**
   * Consomme un jeton d'un des types attendus. Null s'il est inconnu, d'un autre type, déjà utilisé
   * ou expiré. La consommation est atomique : deux requêtes simultanées ne l'utilisent pas deux fois.
   */
  async consommer(
    client: Client,
    jeton: string,
    types: readonly TypeJeton[],
  ): Promise<{ utilisateurId: string; type: TypeJeton } | null> {
    const ligne = await client.jetonCompte.findUnique({ where: { empreinte: empreinte(jeton) } });
    if (!ligne || !types.includes(ligne.type)) return null;
    const maintenant = new Date();
    const { count } = await client.jetonCompte.updateMany({
      where: { id: ligne.id, dateUtilisation: null, dateExpiration: { gt: maintenant } },
      data: { dateUtilisation: maintenant },
    });
    return count === 1 ? { utilisateurId: ligne.utilisateurId, type: ligne.type } : null;
  }
}
