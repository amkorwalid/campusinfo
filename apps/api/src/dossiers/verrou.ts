import type { Prisma } from '@campusinfo/db';
import type { StatutDossier } from '@campusinfo/shared';
import { HttpStatus } from '@nestjs/common';
import { ErreurMetier } from '../commun/erreurs.ts';

export interface DossierVerrouille {
  statut: StatutDossier;
  conseillerId: string | null;
  etudiantId: string;
  paysDestinationId: string | null;
  reference: string;
}

/**
 * Verrouille la ligne du dossier jusqu'à la fin de la transaction : les écritures d'un même dossier
 * (documents, candidatures, visa, paiements, changements de statut) s'exécutent l'une après l'autre,
 * et la décision prise sur le statut lu reste vraie jusqu'au commit.
 */
export const verrouillerDossier = async (
  tx: Prisma.TransactionClient,
  dossierId: string,
): Promise<DossierVerrouille> => {
  const [dossier] = await tx.$queryRaw<DossierVerrouille[]>`
    SELECT "statut", "conseillerId", "etudiantId", "paysDestinationId", "reference"
    FROM "Dossier" WHERE "id" = ${dossierId}::uuid FOR UPDATE`;
  if (!dossier) throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Dossier introuvable');
  return dossier;
};

/** 422 ETAPE_INCOMPATIBLE si le dossier n'est pas dans l'un des statuts attendus pour cette action. */
export const exigerStatutDossier = (
  dossier: Pick<DossierVerrouille, 'statut'>,
  attendus: readonly StatutDossier[],
  action: string,
): void => {
  if (!attendus.includes(dossier.statut)) {
    throw new ErreurMetier(
      HttpStatus.UNPROCESSABLE_ENTITY,
      'ETAPE_INCOMPATIBLE',
      `${action} : impossible quand le dossier est au statut ${dossier.statut}`,
    );
  }
};
