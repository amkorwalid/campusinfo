import { Global, Module } from '@nestjs/common';
import { FILE_EMAILS, FileEmailsBullmq } from './file-emails.ts';

/** Envois asynchrones (emails pour l'instant ; notifications et WhatsApp en phase 6). */
@Global()
@Module({
  providers: [{ provide: FILE_EMAILS, useClass: FileEmailsBullmq }],
  exports: [FILE_EMAILS],
})
export class NotificationsModule {}
