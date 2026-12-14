import { Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { NotificationsService } from './notifications.service.ts';

/** Notifications dans l'application de l'utilisateur connecté : jamais celles d'un autre. */
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  lister(@UtilisateurCourant() u: UtilisateurConnecte, @Query('nonLues') nonLues?: string) {
    return this.notifications.lister(u.id, nonLues === 'true');
  }

  @Post('lues')
  @HttpCode(HttpStatus.OK)
  async toutMarquerLu(@UtilisateurCourant() u: UtilisateurConnecte) {
    return { marquees: await this.notifications.toutMarquerLu(u.id) };
  }

  @Post(':id/lue')
  @HttpCode(HttpStatus.NO_CONTENT)
  async marquerLue(@UtilisateurCourant() u: UtilisateurConnecte, @Param('id') id: string) {
    await this.notifications.marquerLue(u.id, identifiantOu404(id, 'Notification'));
  }
}
