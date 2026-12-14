import { type Prisma } from '@campusinfo/db';
import { HttpStatus, Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { ErreurMetier } from '../commun/erreurs.ts';
import { codePrisma } from '../commun/prisma.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import type {
  schemaDocumentRequis,
  schemaDocumentRequisModif,
  schemaFiltreProgrammes,
  schemaPays,
  schemaPaysModif,
  schemaProgramme,
  schemaProgrammeModif,
  schemaUniversite,
  schemaUniversiteModif,
} from './schemas.ts';

const introuvable = (nom: string) =>
  new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', `${nom} introuvable`);

/**
 * Traduit les erreurs de base de données d'une écriture du catalogue :
 * doublon (P2002), référence inconnue (P2003 à la création), ligne absente (P2025).
 */
const traduire = (nom: string, action: 'ecriture' | 'suppression') => (erreur: unknown) => {
  switch (codePrisma(erreur)) {
    case 'P2025':
      throw introuvable(nom);
    case 'P2002':
      throw new ErreurMetier(HttpStatus.CONFLICT, 'CONFLIT', `${nom} : cette entrée existe déjà`);
    case 'P2003':
      throw action === 'suppression'
        ? new ErreurMetier(
            HttpStatus.CONFLICT,
            'CONFLIT',
            `${nom} est utilisé(e) par des dossiers ou d'autres éléments : suppression impossible`,
          )
        : new ErreurMetier(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'DONNEES_INVALIDES',
            'Référence inconnue',
            {
              champs: ['paysId', 'universiteId'],
            },
          );
    default:
      throw erreur;
  }
};

const dateOuNull = (valeur: string | null | undefined) =>
  valeur === undefined ? undefined : valeur === null ? null : new Date(`${valeur}T00:00:00.000Z`);

/** Catalogue : pays, universités, programmes et documents requis par pays. Lecture publique, écriture administrateur. */
@Injectable()
export class CatalogueService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- Lecture ----------

  listerPays() {
    return this.prisma.pays.findMany({
      orderBy: { nom: 'asc' },
      select: { id: true, code: true, nom: true },
    });
  }

  async lirePays(paysId: string) {
    const pays = await this.prisma.pays.findUnique({
      where: { id: paysId },
      select: { id: true, code: true, nom: true },
    });
    if (!pays) throw introuvable('Pays');
    return pays;
  }

  async listerUniversites(paysId: string) {
    await this.lirePays(paysId);
    return this.prisma.universite.findMany({
      where: { paysId },
      orderBy: { nom: 'asc' },
      include: { programmes: { orderBy: { intitule: 'asc' } } },
    });
  }

  listerProgrammes(filtre: z.output<typeof schemaFiltreProgrammes>) {
    const where: Prisma.ProgrammeWhereInput = {
      ...(filtre.niveau ? { niveau: filtre.niveau } : {}),
      ...(filtre.paysId ? { universite: { paysId: filtre.paysId } } : {}),
    };
    return this.prisma.programme.findMany({
      where,
      orderBy: [{ intitule: 'asc' }],
      include: {
        universite: {
          select: {
            id: true,
            nom: true,
            ville: true,
            pays: { select: { id: true, code: true, nom: true } },
          },
        },
      },
    });
  }

  async listerDocumentsRequis(paysId: string) {
    await this.lirePays(paysId);
    return this.prisma.documentRequis.findMany({
      where: { paysId },
      orderBy: [{ obligatoire: 'desc' }, { type: 'asc' }],
    });
  }

  // ---------- Écriture (administrateur) ----------

  creerPays(donnees: z.output<typeof schemaPays>) {
    return this.prisma.pays.create({ data: donnees }).catch(traduire('Pays', 'ecriture'));
  }

  modifierPays(id: string, donnees: z.output<typeof schemaPaysModif>) {
    return this.prisma.pays
      .update({ where: { id }, data: donnees })
      .catch(traduire('Pays', 'ecriture'));
  }

  supprimerPays(id: string) {
    return this.prisma.pays.delete({ where: { id } }).catch(traduire('Pays', 'suppression'));
  }

  creerUniversite(donnees: z.output<typeof schemaUniversite>) {
    return this.prisma.universite
      .create({ data: donnees })
      .catch(traduire('Université', 'ecriture'));
  }

  modifierUniversite(id: string, donnees: z.output<typeof schemaUniversiteModif>) {
    return this.prisma.universite
      .update({ where: { id }, data: donnees })
      .catch(traduire('Université', 'ecriture'));
  }

  supprimerUniversite(id: string) {
    return this.prisma.universite
      .delete({ where: { id } })
      .catch(traduire('Université', 'suppression'));
  }

  creerProgramme(donnees: z.output<typeof schemaProgramme>) {
    return this.prisma.programme
      .create({
        data: { ...donnees, dateLimiteCandidature: dateOuNull(donnees.dateLimiteCandidature) },
      })
      .catch(traduire('Programme', 'ecriture'));
  }

  modifierProgramme(id: string, donnees: z.output<typeof schemaProgrammeModif>) {
    return this.prisma.programme
      .update({
        where: { id },
        data: { ...donnees, dateLimiteCandidature: dateOuNull(donnees.dateLimiteCandidature) },
      })
      .catch(traduire('Programme', 'ecriture'));
  }

  supprimerProgramme(id: string) {
    return this.prisma.programme
      .delete({ where: { id } })
      .catch(traduire('Programme', 'suppression'));
  }

  async creerDocumentRequis(paysId: string, donnees: z.output<typeof schemaDocumentRequis>) {
    await this.lirePays(paysId);
    return this.prisma.documentRequis
      .create({ data: { ...donnees, paysId } })
      .catch(traduire('Document requis', 'ecriture'));
  }

  modifierDocumentRequis(id: string, donnees: z.output<typeof schemaDocumentRequisModif>) {
    return this.prisma.documentRequis
      .update({ where: { id }, data: donnees })
      .catch(traduire('Document requis', 'ecriture'));
  }

  supprimerDocumentRequis(id: string) {
    return this.prisma.documentRequis
      .delete({ where: { id } })
      .catch(traduire('Document requis', 'suppression'));
  }
}
