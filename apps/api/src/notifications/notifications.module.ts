import { Global, Module } from '@nestjs/common';
import { FILE_EMAILS, FileEmailsBullmq } from './file-emails.ts';
import { FILE_WHATSAPP, FileWhatsappBullmq } from './file-whatsapp.ts';
import { NotificationsController } from './notifications.controller.ts';
import { NotificationsService } from './notifications.service.ts';

/** Envois asynchrones (emails pour l'instant ; notifications et WhatsApp en phase 6). */
@Global()
@Module({
  controllers: [NotificationsController],
  providers: [
    { provide: FILE_EMAILS, useClass: FileEmailsBullmq },
    { provide: FILE_WHATSAPP, useClass: FileWhatsappBullmq },
    NotificationsService,
  ],
  exports: [FILE_EMAILS, FILE_WHATSAPP, NotificationsService],
})
export class NotificationsModule {}
