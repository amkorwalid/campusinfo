import { type TypeNotification } from '@campusinfo/shared';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ErreurMetier } from '../commun/erreurs.ts';
import { CONFIG, type Config } from '../config/config.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { FILE_EMAILS, type FileEmails } from './file-emails.ts';
import { FILE_WHATSAPP, type FileWhatsapp } from './file-whatsapp.ts';

export interface DemandeNotification {
  utilisateurId: string;
  type: TypeNotification;
  /** Texte affiché dans l'application ; il sert aussi de corps à l'email et au message WhatsApp. */
  message: string;
  /** Lien relatif dans le web (ex. /etudiant/documents), ajouté à l'email. */
  lien?: string;
  /** Sujet de l'email ; sans lui, aucun email. */
  sujetEmail?: string;
  /** Nom du job d'email (suivi dans la file) ; sinon dérivé du type. */
  nomJob?: string;
  whatsapp?: boolean;
}

/**
 * Point unique des notifications : une ligne dans l'application, plus l'email et le message WhatsApp
 * placés dans leurs files. Rien n'est envoyé pendant la requête HTTP (CLAUDE.md) : le worker envoie.
 * Une file indisponible n'annule jamais l'événement métier : on journalise sans donnée personnelle.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_EMAILS) private readonly emails: FileEmails,
    @Inject(FILE_WHATSAPP) private readonly whatsapp: FileWhatsapp,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async notifier(d: DemandeNotification): Promise<void> {
    try {
      const utilisateur = await this.prisma.utilisateur.findUnique({
        where: { id: d.utilisateurId },
        select: { email: true, prenom: true, telephone: true, statutCompte: true },
      });
      if (!utilisateur || utilisateur.statutCompte === 'DESACTIVE') return;
      await this.prisma.notification.create({
        data: {
          utilisateurId: d.utilisateurId,
          type: d.type,
          canal: 'APPLICATION',
          message: d.message,
        },
      });
      const lien = d.lien ? `\n\n${this.config.WEB_URL}${d.lien}` : '';
      if (d.sujetEmail) {
        await this.emails.planifier(d.nomJob ?? `notification-${d.type.toLowerCase()}`, {
          destinataire: utilisateur.email,
          sujet: d.sujetEmail,
          texte: `Bonjour ${utilisateur.prenom},\n\n${d.message}${lien}\n\nL'équipe Campus Info`,
        });
      }
      if (d.whatsapp && this.config.WHATSAPP_ACTIVE && utilisateur.telephone) {
        await this.whatsapp.planifier({ destinataire: utilisateur.telephone, texte: d.message });
      }
    } catch (erreur) {
      this.logger.error(`Notification « ${d.type} » non envoyée : ${(erreur as Error).message}`);
    }
  }

  /** Prévient l'étudiant propriétaire d'un dossier. */
  async notifierEtudiant(dossierId: string, d: Omit<DemandeNotification, 'utilisateurId'>) {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id: dossierId },
      select: { etudiantId: true },
    });
    if (dossier) await this.notifier({ ...d, utilisateurId: dossier.etudiantId });
  }

  /** Prévient le conseiller assigné, s'il y en a un. */
  async notifierConseiller(dossierId: string, d: Omit<DemandeNotification, 'utilisateurId'>) {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id: dossierId },
      select: { conseillerId: true },
    });
    if (dossier?.conseillerId) await this.notifier({ ...d, utilisateurId: dossier.conseillerId });
  }

  // ---------- Lecture par l'utilisateur ----------

  lister(utilisateurId: string, seulementNonLues = false) {
    return this.prisma.notification.findMany({
      where: { utilisateurId, canal: 'APPLICATION', ...(seulementNonLues ? { lue: false } : {}) },
      orderBy: { id: 'desc' },
      take: 100,
      select: { id: true, type: true, message: true, lue: true, dateCreation: true },
    });
  }

  async marquerLue(utilisateurId: string, id: string): Promise<void> {
    const { count } = await this.prisma.notification.updateMany({
      where: { id, utilisateurId },
      data: { lue: true },
    });
    if (count === 0)
      throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Notification introuvable');
  }

  async toutMarquerLu(utilisateurId: string): Promise<number> {
    const { count } = await this.prisma.notification.updateMany({
      where: { utilisateurId, lue: false },
      data: { lue: true },
    });
    return count;
  }
}
