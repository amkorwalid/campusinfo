import { HttpStatus, Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { PrismaService } from '../infra/prisma.service.ts';

const date = z.iso.date();
export const schemaTache = z.object({
  titre: z.string().trim().min(1).max(200),
  echeance: date.optional(),
});
export const schemaTacheModif = z.object({
  titre: z.string().trim().min(1).max(200).optional(),
  echeance: date.nullable().optional(),
  terminee: z.boolean().optional(),
});

const SELECTION = {
  id: true,
  titre: true,
  echeance: true,
  terminee: true,
  dossierId: true,
  conseillerId: true,
  dossier: { select: { reference: true } },
} as const;

/** Tâches et rappels des conseillers. Chacun gère les siennes ; l'administrateur voit et gère toutes. */
@Injectable()
export class TachesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Mes tâches (conseiller) ou toutes (administrateur), non terminées d'abord, par échéance. */
  lister(u: UtilisateurConnecte, terminees = false) {
    return this.prisma.tache.findMany({
      where: {
        ...(u.role === 'ADMINISTRATEUR' ? {} : { conseillerId: u.id }),
        ...(terminees ? {} : { terminee: false }),
      },
      select: SELECTION,
      orderBy: [{ terminee: 'asc' }, { echeance: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
    });
  }

  listerDuDossier(dossierId: string) {
    return this.prisma.tache.findMany({
      where: { dossierId },
      select: SELECTION,
      orderBy: [{ terminee: 'asc' }, { id: 'asc' }],
    });
  }

  creer(dossierId: string, donnees: z.output<typeof schemaTache>, u: UtilisateurConnecte) {
    return this.prisma.tache.create({
      data: {
        dossierId,
        conseillerId: u.id,
        titre: donnees.titre,
        echeance: donnees.echeance ? new Date(`${donnees.echeance}T00:00:00.000Z`) : null,
      },
      select: SELECTION,
    });
  }

  async modifier(id: string, donnees: z.output<typeof schemaTacheModif>, u: UtilisateurConnecte) {
    await this.exiger(id, u);
    return this.prisma.tache.update({
      where: { id },
      data: {
        titre: donnees.titre,
        terminee: donnees.terminee,
        echeance:
          donnees.echeance === undefined
            ? undefined
            : donnees.echeance === null
              ? null
              : new Date(`${donnees.echeance}T00:00:00.000Z`),
      },
      select: SELECTION,
    });
  }

  async supprimer(id: string, u: UtilisateurConnecte): Promise<void> {
    await this.exiger(id, u);
    await this.prisma.tache.delete({ where: { id } });
  }

  /** 404 si la tâche n'existe pas, 403 si elle appartient à un autre conseiller. */
  private async exiger(id: string, u: UtilisateurConnecte): Promise<void> {
    const tache = await this.prisma.tache.findUnique({
      where: { id },
      select: { conseillerId: true },
    });
    if (!tache) throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Tâche introuvable');
    if (u.role !== 'ADMINISTRATEUR' && tache.conseillerId !== u.id) {
      throw new ErreurMetier(
        HttpStatus.FORBIDDEN,
        'ACCES_REFUSE',
        'Cette tâche est celle d’un autre conseiller',
      );
    }
  }
}
