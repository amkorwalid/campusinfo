import { Module } from '@nestjs/common';
import { DossiersModule } from '../dossiers/dossiers.module.ts';
import { BilanController } from './bilan.controller.ts';
import { BilanService } from './bilan.service.ts';

@Module({ imports: [DossiersModule], controllers: [BilanController], providers: [BilanService] })
export class BilanModule {}
