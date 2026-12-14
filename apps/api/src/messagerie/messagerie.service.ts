import { Injectable } from '@nestjs/common';
import { PrismaService } from '../infra/prisma.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';

@Injectable()
export class MessagerieService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  lister(dossierId: string) {
    return this.prisma.message.findMany({
      where: { dossierId },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        contenu: true,
        dateEnvoi: true,
        lu: true,
        auteur: { select: { id: true, prenom: true, nom: true, role: true } },
      },
    });
  }

  /** Envoie un message sur le dossier ; l'autre partie est notifiée (application + email). */
  async envoyer(dossierId: string, contenu: string, auteur: { id: string; role: string }) {
    const message = await this.prisma.message.create({
      data: { dossierId, contenu, auteurId: auteur.id },
      select: {
        id: true,
        contenu: true,
        dateEnvoi: true,
        lu: true,
        auteur: { select: { id: true, prenom: true, nom: true, role: true } },
      },
    });
    const demande = {
      type: 'MESSAGE' as const,
      message: 'Vous avez reçu un nouveau message sur votre dossier.',
      sujetEmail: 'Campus Info — nouveau message',
    };
    if (auteur.role === 'ETUDIANT') {
      await this.notifications.notifierConseiller(dossierId, {
        ...demande,
        lien: `/conseiller/dossiers/${dossierId}`,
      });
    } else {
      await this.notifications.notifierEtudiant(dossierId, {
        ...demande,
        lien: '/etudiant/messages',
        whatsapp: true,
      });
    }
    return message;
  }

  /** Marque comme lus les messages de l'autre partie. */
  async marquerLus(dossierId: string, lecteurId: string): Promise<number> {
    const { count } = await this.prisma.message.updateMany({
      where: { dossierId, lu: false, auteurId: { not: lecteurId } },
      data: { lu: true },
    });
    return count;
  }
}
