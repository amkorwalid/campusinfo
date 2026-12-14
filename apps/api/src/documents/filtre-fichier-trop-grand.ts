import { TAILLE_MAX_DOCUMENT_OCTETS, type ErreurApi } from '@campusinfo/shared';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  PayloadTooLargeException,
} from '@nestjs/common';
import type { Response } from 'express';

/**
 * Multer coupe l'envoi au-delà de la limite et lève une 413 sans code : on la traduit pour que le web
 * affiche le bon message, comme pour toutes les autres erreurs de l'API.
 */
@Catch(PayloadTooLargeException)
export class FiltreFichierTropGrand implements ExceptionFilter {
  catch(_: PayloadTooLargeException, hote: ArgumentsHost): void {
    const corps: ErreurApi = {
      statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
      code: 'FICHIER_TROP_GRAND',
      message: `Le fichier dépasse ${TAILLE_MAX_DOCUMENT_OCTETS / 1024 / 1024} Mo`,
    };
    hote.switchToHttp().getResponse<Response>().status(HttpStatus.PAYLOAD_TOO_LARGE).json(corps);
  }
}
