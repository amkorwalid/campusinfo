import { Global, Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module.ts';
import { DossiersModule } from '../dossiers/dossiers.module.ts';
import { FILE_RECUS, FileRecusBullmq } from './file-recus.ts';
import { FacturesController, PrestationsController } from './facturation.controller.ts';
import { FacturesService } from './factures.service.ts';
import { PaiementsService } from './paiements.service.ts';
import { PrestationsService } from './prestations.service.ts';

@Global()
@Module({
  imports: [DossiersModule, DocumentsModule],
  controllers: [PrestationsController, FacturesController],
  providers: [
    FacturesService,
    PaiementsService,
    PrestationsService,
    { provide: FILE_RECUS, useClass: FileRecusBullmq },
  ],
  exports: [FacturesService, FILE_RECUS],
})
export class FacturationModule {}
