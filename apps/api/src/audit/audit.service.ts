import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from '../infra/prisma.service.ts';

export const schemaFiltreAudit = z.object({
  action: z.string().trim().max(60).optional(),
  entite: z.string().trim().max(60).optional(),
  acteurId: z.uuid().optional(),
  du: z.iso.date().optional(),
  au: z.iso.date().optional(),
  /** Curseur : identifiant de la dernière ligne reçue (les identifiants UUIDv7 sont triés par date). */
  avant: z.uuid().optional(),
  limite: z.coerce.number().int().min(1).max(200).default(50),
});
export type FiltreAudit = z.output<typeof schemaFiltreAudit>;

const SELECTION = {
  id: true,
  action: true,
  entite: true,
  entiteId: true,
  adresseIP: true,
  date: true,
  acteur: { select: { id: true, prenom: true, nom: true, role: true } },
} as const;

/** Journal d'audit : lecture seule, réservée à l'administrateur. Jamais d'écriture depuis cette API. */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  private where(f: Omit<FiltreAudit, 'limite' | 'avant'>) {
    return {
      ...(f.action ? { action: f.action } : {}),
      ...(f.entite ? { entite: f.entite } : {}),
      ...(f.acteurId ? { acteurId: f.acteurId } : {}),
      ...(f.du || f.au
        ? {
            date: {
              ...(f.du ? { gte: new Date(`${f.du}T00:00:00.000Z`) } : {}),
              ...(f.au
                ? { lt: new Date(new Date(`${f.au}T00:00:00.000Z`).getTime() + 86_400_000) }
                : {}),
            },
          }
        : {}),
    };
  }

  async lister(filtre: FiltreAudit) {
    const lignes = await this.prisma.journalAudit.findMany({
      where: { ...this.where(filtre), ...(filtre.avant ? { id: { lt: filtre.avant } } : {}) },
      orderBy: { id: 'desc' },
      take: filtre.limite + 1,
      select: SELECTION,
    });
    const suite = lignes.length > filtre.limite;
    const page = suite ? lignes.slice(0, filtre.limite) : lignes;
    return { lignes: page, curseurSuivant: suite ? page[page.length - 1]!.id : null };
  }

  /** Actions et entités présentes : alimente les filtres de l'écran. */
  async valeursFiltres() {
    const [actions, entites] = await Promise.all([
      this.prisma.journalAudit.findMany({
        distinct: ['action'],
        select: { action: true },
        orderBy: { action: 'asc' },
      }),
      this.prisma.journalAudit.findMany({
        distinct: ['entite'],
        select: { entite: true },
        orderBy: { entite: 'asc' },
      }),
    ]);
    return { actions: actions.map((a) => a.action), entites: entites.map((e) => e.entite) };
  }

  /** Lignes pour l'export CSV, avec les mêmes filtres, plafonnées. */
  exporter(filtre: Omit<FiltreAudit, 'limite' | 'avant'>) {
    return this.prisma.journalAudit.findMany({
      where: this.where(filtre),
      orderBy: { id: 'desc' },
      take: 10_000,
      select: SELECTION,
    });
  }
}
