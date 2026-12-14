import {
  CanalRendezVous,
  estTransitionRendezVousAutorisee,
  type StatutRendezVous,
} from '@campusinfo/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { schemaEmail } from '../auth/schemas.ts';
import { REGLES, Limiteur } from '../auth/limiteur/limiteur.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';

const canal = z.enum(Object.values(CanalRendezVous) as [CanalRendezVous, ...CanalRendezVous[]]);
/** Date du rendez-vous : dans le futur, au plus 120 jours. */
const dateHeure = z.iso.datetime().refine((v) => {
  const t = new Date(v).getTime();
  return t > Date.now() && t < Date.now() + 120 * 86_400_000;
}, 'Date de rendez-vous invalide');

/** Formulaire de rappel du site public : prospect sans compte, consentement obligatoire (loi 09-08). */
export const schemaDemandePublique = z.object({
  nom: z.string().trim().min(1).max(150),
  telephone: z.string().trim().min(6).max(30),
  email: schemaEmail.optional(),
  dateHeure,
  canal,
  consentement: z.literal(true),
});
export const schemaDemandeEtudiant = z.object({ dateHeure, canal });
export const schemaChangementStatut = z.object({
  statut: z.enum(['CONFIRME', 'HONORE', 'ANNULE', 'ABSENT']),
});

const SELECTION = {
  id: true,
  dateHeure: true,
  statut: true,
  canal: true,
  nomProspect: true,
  telephoneProspect: true,
  etudiantId: true,
  conseillerId: true,
  etudiant: { select: { utilisateur: { select: { prenom: true, nom: true } } } },
} as const;

const conflit = (message: string) => new ErreurMetier(HttpStatus.CONFLICT, 'CONFLIT', message);

@Injectable()
export class RendezVousService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly limiteur: Limiteur,
  ) {}

  /** Demande d'un visiteur sans compte : confiée au conseiller le moins chargé. */
  async demandePublique(donnees: z.output<typeof schemaDemandePublique>, ip: string) {
    await this.limiteur.consommer(REGLES.demandeRendezVous, ip);
    const conseillerId = await this.conseillerLeMoinsCharge();
    const cree = await this.creer({
      conseillerId,
      dateHeure: new Date(donnees.dateHeure),
      canal: donnees.canal,
      nomProspect: donnees.nom,
      telephoneProspect: donnees.telephone,
      emailProspect: donnees.email ?? null,
      consentement: new Date(),
    });
    await this.prevenirConseiller(conseillerId, 'Nouvelle demande de rendez-vous d’un visiteur.');
    // Pas d'identifiant interne ni de conseiller renvoyés à un visiteur anonyme.
    return { demande: 'enregistree' as const, dateHeure: cree.dateHeure };
  }

  /** Demande d'un étudiant : avec son conseiller s'il en a un, sinon le moins chargé. */
  async demandeEtudiant(donnees: z.output<typeof schemaDemandeEtudiant>, u: UtilisateurConnecte) {
    const dossier = await this.prisma.dossier.findFirst({
      where: { etudiantId: u.id, statut: { not: 'ARCHIVE' } },
      select: { conseillerId: true },
    });
    const conseillerId = dossier?.conseillerId ?? (await this.conseillerLeMoinsCharge());
    const cree = await this.creer({
      conseillerId,
      dateHeure: new Date(donnees.dateHeure),
      canal: donnees.canal,
      etudiantId: u.id,
    });
    await this.prevenirConseiller(conseillerId, 'Un étudiant demande un rendez-vous.');
    return this.lire(cree.id);
  }

  /** Étudiant : les siens ; conseiller : les siens ; administrateur : tous. */
  lister(u: UtilisateurConnecte) {
    const where =
      u.role === 'ADMINISTRATEUR'
        ? {}
        : u.role === 'CONSEILLER'
          ? { conseillerId: u.id }
          : { etudiantId: u.id };
    return this.prisma.rendezVous.findMany({
      where,
      select: SELECTION,
      orderBy: [{ dateHeure: 'asc' }, { id: 'asc' }],
    });
  }

  async changerStatut(id: string, vers: StatutRendezVous, u: UtilisateurConnecte) {
    const rdv = await this.prisma.rendezVous.findUnique({ where: { id }, select: SELECTION });
    if (!rdv)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Rendez-vous introuvable');
    const proprietaire =
      u.role === 'ADMINISTRATEUR' ||
      rdv.conseillerId === u.id ||
      (u.role === 'ETUDIANT' && rdv.etudiantId === u.id);
    // L'étudiant peut seulement annuler son rendez-vous.
    if (!proprietaire || (u.role === 'ETUDIANT' && vers !== 'ANNULE')) {
      throw new ErreurMetier(HttpStatus.FORBIDDEN, 'ACCES_REFUSE', 'Accès refusé à ce rendez-vous');
    }
    if (!estTransitionRendezVousAutorisee(rdv.statut, vers)) {
      throw new ErreurMetier(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'TRANSITION_INTERDITE',
        `Transition interdite : ${rdv.statut} → ${vers}`,
      );
    }
    if (vers === 'CONFIRME') await this.exigerCreneauLibre(rdv.conseillerId, rdv.dateHeure, id);
    await this.prisma.rendezVous.update({ where: { id }, data: { statut: vers } });
    if (rdv.etudiantId && u.id !== rdv.etudiantId && (vers === 'CONFIRME' || vers === 'ANNULE')) {
      await this.notifications.notifier({
        utilisateurId: rdv.etudiantId,
        type: 'RENDEZ_VOUS',
        message:
          vers === 'CONFIRME'
            ? 'Votre rendez-vous est confirmé.'
            : 'Votre rendez-vous a été annulé.',
        sujetEmail: 'Campus Info — votre rendez-vous',
        lien: '/etudiant/rendez-vous',
        whatsapp: true,
      });
    } else if (u.id === rdv.etudiantId && vers === 'ANNULE') {
      await this.prevenirConseiller(rdv.conseillerId, 'Un étudiant a annulé son rendez-vous.');
    }
    return this.lire(id);
  }

  // ---------- Internes ----------

  private async lire(id: string) {
    return this.prisma.rendezVous.findUniqueOrThrow({ where: { id }, select: SELECTION });
  }

  private async creer(data: {
    conseillerId: string;
    dateHeure: Date;
    canal: CanalRendezVous;
    etudiantId?: string;
    nomProspect?: string;
    telephoneProspect?: string;
    emailProspect?: string | null;
    consentement?: Date;
  }) {
    await this.exigerCreneauLibre(data.conseillerId, data.dateHeure);
    return this.prisma.rendezVous.create({ data, select: { id: true, dateHeure: true } });
  }

  /** Un conseiller n'a pas deux rendez-vous (demandés ou confirmés) à la même heure. */
  private async exigerCreneauLibre(conseillerId: string, dateHeure: Date, sauf?: string) {
    const pris = await this.prisma.rendezVous.findFirst({
      where: {
        conseillerId,
        dateHeure,
        statut: { in: ['DEMANDE', 'CONFIRME'] },
        ...(sauf ? { id: { not: sauf } } : {}),
      },
      select: { id: true },
    });
    if (pris) throw conflit('Ce créneau n’est plus disponible');
  }

  /** Conseiller actif avec le moins de rendez-vous à venir (demandés ou confirmés). */
  private async conseillerLeMoinsCharge(): Promise<string> {
    const conseillers = await this.prisma.conseiller.findMany({
      where: { utilisateur: { statutCompte: 'ACTIF', role: 'CONSEILLER' } },
      select: {
        utilisateurId: true,
        _count: {
          select: {
            rendezVous: {
              where: { dateHeure: { gt: new Date() }, statut: { in: ['DEMANDE', 'CONFIRME'] } },
            },
          },
        },
      },
    });
    const choisi = conseillers.sort(
      (a, b) =>
        a._count.rendezVous - b._count.rendezVous || a.utilisateurId.localeCompare(b.utilisateurId),
    )[0];
    if (!choisi) {
      throw new ErreurMetier(
        HttpStatus.SERVICE_UNAVAILABLE,
        'INTROUVABLE',
        'Aucun conseiller disponible pour le moment',
      );
    }
    return choisi.utilisateurId;
  }

  private prevenirConseiller(conseillerId: string, message: string) {
    return this.notifications.notifier({
      utilisateurId: conseillerId,
      type: 'RENDEZ_VOUS',
      message,
      sujetEmail: 'Campus Info — rendez-vous',
      lien: '/conseiller/rendez-vous',
    });
  }
}
