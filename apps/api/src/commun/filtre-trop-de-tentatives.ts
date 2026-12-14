import { type ArgumentsHost, Catch, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { TropDeTentatives } from './erreurs.ts';

/** Répond 429 avec l'en-tête Retry-After (en secondes). */
@Catch(TropDeTentatives)
export class FiltreTropDeTentatives implements ExceptionFilter {
  catch(erreur: TropDeTentatives, hote: ArgumentsHost): void {
    const reponse = hote.switchToHttp().getResponse<Response>();
    reponse
      .status(erreur.getStatus())
      .setHeader('Retry-After', String(erreur.reessayerDansSecondes))
      .json(erreur.getResponse());
  }
}
