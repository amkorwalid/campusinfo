import { HttpStatus, Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { ErreurMetier } from '../commun/erreurs.ts';
import { codePrisma } from '../commun/prisma.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import type { schemaPrestation, schemaPrestationModif } from './schemas.ts';

const introuvable = () =>
  new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Prestation introuvable');

/** Prestations et tarifs, gérés par l'administrateur. */
@Injectable()
export class PrestationsService {
  constructor(private readonly prisma: PrismaService) {}

  lister() {
    return this.prisma.prestation.findMany({ orderBy: { libelle: 'asc' } });
  }

  creer(donnees: z.output<typeof schemaPrestation>) {
    return this.prisma.prestation.create({ data: donnees });
  }

  modifier(id: string, donnees: z.output<typeof schemaPrestationModif>) {
    return this.prisma.prestation.update({ where: { id }, data: donnees }).catch((e: unknown) => {
      throw codePrisma(e) === 'P2025' ? introuvable() : e;
    });
  }

  /** Une prestation déjà facturée ne se supprime pas : les factures gardent leurs lignes. */
  async supprimer(id: string): Promise<void> {
    try {
      await this.prisma.prestation.delete({ where: { id } });
    } catch (e) {
      if (codePrisma(e) === 'P2025') throw introuvable();
      if (codePrisma(e) === 'P2003') {
        throw new ErreurMetier(
          HttpStatus.CONFLICT,
          'CONFLIT',
          'Cette prestation figure sur des factures',
        );
      }
      throw e;
    }
  }
}
