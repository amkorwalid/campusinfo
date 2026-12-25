import { Module } from '@nestjs/common';
import { DossiersModule } from '../dossiers/dossiers.module.ts';
import { VisaController } from './visa.controller.ts';
import { VisaService } from './visa.service.ts';

@Module({
  imports: [DossiersModule],
  controllers: [VisaController],
  providers: [VisaService],
})
export class VisaModule {}
