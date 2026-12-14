import { Module } from '@nestjs/common';
import { CandidaturesModule } from '../candidatures/candidatures.module.ts';
import { DossiersModule } from '../dossiers/dossiers.module.ts';
import { MoiController } from './moi.controller.ts';

@Module({ imports: [DossiersModule, CandidaturesModule], controllers: [MoiController] })
export class MoiModule {}
