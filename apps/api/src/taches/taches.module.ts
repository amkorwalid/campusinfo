import { Module } from '@nestjs/common';
import { TachesController } from './taches.controller.ts';
import { TachesService } from './taches.service.ts';

@Module({ controllers: [TachesController], providers: [TachesService] })
export class TachesModule {}
