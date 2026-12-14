import { Module } from '@nestjs/common';
import { DossiersModule } from '../dossiers/dossiers.module.ts';
import { CandidaturesController } from './candidatures.controller.ts';
import { CandidaturesService } from './candidatures.service.ts';

@Module({
  imports: [DossiersModule],
  controllers: [CandidaturesController],
  providers: [CandidaturesService],
  exports: [CandidaturesService],
})
export class CandidaturesModule {}
