import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../autorisation/decorateurs.ts';
import { type Sante, SanteService } from './sante.service.ts';

/** GET /api/sante : état des dépendances. 200 si tout répond, 503 sinon. Route publique, sans donnée. */
@Public()
@Controller('sante')
export class SanteController {
  constructor(private readonly sante: SanteService) {}

  @Get()
  async verifier(@Res({ passthrough: true }) reponse: Response): Promise<Sante> {
    const resultat = await this.sante.verifier();
    reponse.status(resultat.statut === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return resultat;
  }
}
