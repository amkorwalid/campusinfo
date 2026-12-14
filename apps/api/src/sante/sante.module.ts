import { Module } from '@nestjs/common';
import { SanteController } from './sante.controller.ts';
import { SanteService } from './sante.service.ts';

@Module({
  controllers: [SanteController],
  providers: [SanteService],
})
export class SanteModule {}
