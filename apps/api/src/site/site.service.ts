import { CLES_CONTENU_SITE, CONTENU_SITE_PAR_DEFAUT, estCleContenuSite } from '@campusinfo/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ErreurMetier } from '../commun/erreurs.ts';
import { PrismaService } from '../infra/prisma.service.ts';

export const schemaContenu = z.object({
  valeurs: z
    .record(z.string(), z.string().max(2000))
    .refine((v) => Object.keys(v).length > 0 && Object.keys(v).every(estCleContenuSite), {
      message: 'Clé de contenu inconnue',
    }),
});

const texte = (max: number) => z.string().trim().min(1).max(max);
const champsTemoignage = {
  nom: texte(100),
  destination: z.string().trim().max(100).nullable().optional(),
  texte: texte(1000),
  /** Date de l'accord écrit de la personne. Sans accord, le témoignage ne peut pas être publié. */
  accord: z.iso.date().nullable().optional(),
  publie: z.boolean(),
  ordre: z.number().int().min(0).max(1000),
};
export const schemaTemoignage = z.object({
  ...champsTemoignage,
  publie: champsTemoignage.publie.default(false),
  ordre: champsTemoignage.ordre.default(0),
});
// Modification partielle : un champ absent reste inchangé (aucune valeur par défaut ne s'applique).
export const schemaTemoignageModif = z.object(champsTemoignage).partial();

const SELECTION_PUBLIQUE = { id: true, nom: true, destination: true, texte: true } as const;

const refus = (message: string) =>
  new ErreurMetier(HttpStatus.UNPROCESSABLE_ENTITY, 'ACCORD_REQUIS', message);

/** Contenu du site public : lecture ouverte à tous, écriture réservée à l'administrateur. */
@Injectable()
export class SiteService {
  constructor(private readonly prisma: PrismaService) {}

  /** Textes par défaut, remplacés par ceux que l'administrateur a saisis (une valeur vide = valeur par défaut vide). */
  async lireContenu(): Promise<Record<string, string>> {
    const lignes = await this.prisma.contenuSite.findMany();
    const contenu: Record<string, string> = { ...CONTENU_SITE_PAR_DEFAUT };
    for (const l of lignes) if (estCleContenuSite(l.cle)) contenu[l.cle] = l.valeur;
    return contenu;
  }

  async modifierContenu(valeurs: Record<string, string>, acteurId: string, adresseIP: string) {
    await this.prisma.$transaction([
      ...Object.entries(valeurs).map(([cle, valeur]) =>
        this.prisma.contenuSite.upsert({
          where: { cle },
          create: { cle, valeur: valeur.trim() },
          update: { valeur: valeur.trim() },
        }),
      ),
      this.prisma.journalAudit.create({
        data: { action: 'SITE_CONTENU_MODIFIE', entite: 'ContenuSite', acteurId, adresseIP },
      }),
    ]);
    return this.lireContenu();
  }

  cles() {
    return CLES_CONTENU_SITE;
  }

  // ---------- Témoignages ----------

  /** Public : seulement les témoignages publiés (et donc avec accord), sans la date d'accord. */
  listerPublies() {
    return this.prisma.temoignage.findMany({
      where: { publie: true },
      orderBy: [{ ordre: 'asc' }, { id: 'asc' }],
      select: SELECTION_PUBLIQUE,
    });
  }

  listerTous() {
    return this.prisma.temoignage.findMany({ orderBy: [{ ordre: 'asc' }, { id: 'asc' }] });
  }

  async creerTemoignage(d: z.output<typeof schemaTemoignage>, acteurId: string, adresseIP: string) {
    if (d.publie && !d.accord)
      throw refus('Un témoignage ne peut être publié qu’avec l’accord de la personne');
    const t = await this.prisma.temoignage.create({
      data: {
        nom: d.nom,
        destination: d.destination ?? null,
        texte: d.texte,
        accord: d.accord ? new Date(`${d.accord}T00:00:00.000Z`) : null,
        publie: d.publie,
        ordre: d.ordre,
      },
    });
    await this.tracer('TEMOIGNAGE_CREE', t.id, acteurId, adresseIP);
    return t;
  }

  async modifierTemoignage(
    id: string,
    d: z.output<typeof schemaTemoignageModif>,
    acteurId: string,
    adresseIP: string,
  ) {
    const existant = await this.prisma.temoignage.findUnique({ where: { id } });
    if (!existant)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Témoignage introuvable');
    const accord =
      d.accord === undefined
        ? existant.accord
        : d.accord
          ? new Date(`${d.accord}T00:00:00.000Z`)
          : null;
    const publie = d.publie ?? existant.publie;
    if (publie && !accord)
      throw refus('Un témoignage ne peut être publié qu’avec l’accord de la personne');
    const t = await this.prisma.temoignage.update({
      where: { id },
      data: {
        nom: d.nom,
        destination: d.destination,
        texte: d.texte,
        ordre: d.ordre,
        accord,
        publie,
      },
    });
    await this.tracer('TEMOIGNAGE_MODIFIE', id, acteurId, adresseIP);
    return t;
  }

  async supprimerTemoignage(id: string, acteurId: string, adresseIP: string) {
    const { count } = await this.prisma.temoignage.deleteMany({ where: { id } });
    if (count === 0)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Témoignage introuvable');
    await this.tracer('TEMOIGNAGE_SUPPRIME', id, acteurId, adresseIP);
  }

  private tracer(action: string, entiteId: string, acteurId: string, adresseIP: string) {
    return this.prisma.journalAudit.create({
      data: { action, entite: 'Temoignage', entiteId, acteurId, adresseIP },
    });
  }
}
