import { type Prisma, prochaineReferenceDossier } from '@campusinfo/db';
import { HttpStatus, Injectable } from '@nestjs/common';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { PrismaService } from '../infra/prisma.service.ts';

/** Champs d'un dossier visibles par ceux qui y ont accès. */
const SELECTION = {
  id: true,
  reference: true,
  statut: true,
  anneeAcademique: true,
  dateOuverture: true,
  dateCloture: true,
  etudiant: { select: { utilisateur: { select: { id: true, prenom: true, nom: true } } } },
  conseiller: { select: { utilisateur: { select: { id: true, prenom: true, nom: true } } } },
} as const satisfies Prisma.DossierSelect;

const presenter = ({
  etudiant,
  conseiller,
  ...dossier
}: Prisma.DossierGetPayload<{ select: typeof SELECTION }>) => ({
  ...dossier,
  etudiant: etudiant.utilisateur,
  conseiller: conseiller?.utilisateur ?? null,
});

export type DossierVu = ReturnType<typeof presenter>;

/**
 * Dossiers. Phase 1 : création à l'inscription et lecture.
 * Phase 2 : changerStatut(), seul point d'entrée des transitions (CLAUDE.md).
 */
@Injectable()
export class DossierService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Ouvre le dossier PROSPECT d'un étudiant qui s'inscrit, dans la transaction de l'inscription.
   * L'historique commence par « null → PROSPECT », auteur : l'étudiant (ÉCART documenté dans le schéma).
   */
  async creerALInscription(tx: Prisma.TransactionClient, etudiantId: string): Promise<string> {
    const dossier = await tx.dossier.create({
      data: { reference: await prochaineReferenceDossier(tx), etudiantId, statut: 'PROSPECT' },
    });
    await tx.historiqueStatut.create({
      data: { dossierId: dossier.id, ancien: null, nouveau: 'PROSPECT', auteurId: etudiantId },
    });
    return dossier.id;
  }

  /** Dossiers visibles : les siens (étudiant), ses assignés (conseiller), tous (administrateur). */
  async lister(utilisateur: UtilisateurConnecte): Promise<DossierVu[]> {
    const where: Prisma.DossierWhereInput =
      utilisateur.role === 'ADMINISTRATEUR'
        ? {}
        : utilisateur.role === 'CONSEILLER'
          ? { conseillerId: utilisateur.id }
          : { etudiantId: utilisateur.id };
    const dossiers = await this.prisma.dossier.findMany({
      where,
      select: SELECTION,
      orderBy: { dateOuverture: 'desc' },
    });
    return dossiers.map(presenter);
  }

  /** Lecture d'un dossier. L'accès est vérifié avant, par AccesDossierGuard. */
  async lire(dossierId: string): Promise<DossierVu> {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id: dossierId },
      select: SELECTION,
    });
    if (!dossier)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Dossier introuvable');
    return presenter(dossier);
  }
}
