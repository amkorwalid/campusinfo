import { Module } from '@nestjs/common';
import { MessagerieController } from './messagerie.controller.ts';
import { MessagerieService } from './messagerie.service.ts';

@Module({ controllers: [MessagerieController], providers: [MessagerieService] })
export class MessagerieModule {}
