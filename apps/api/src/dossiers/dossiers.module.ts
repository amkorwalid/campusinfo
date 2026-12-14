import { Module } from '@nestjs/common';
import { DossierService } from './dossier.service.ts';
import { DossiersController } from './dossiers.controller.ts';

@Module({
  controllers: [DossiersController],
  providers: [DossierService],
  exports: [DossierService],
})
export class DossiersModule {}
