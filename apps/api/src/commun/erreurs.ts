import { type CodeErreur, type ErreurApi } from '@campusinfo/shared';
import { HttpException, HttpStatus } from '@nestjs/common';

/** Erreur HTTP avec un `code` stable que le web traduit en message (voir ErreurApi). */
export class ErreurMetier extends HttpException {
  constructor(
    statut: HttpStatus,
    code: CodeErreur,
    message: string,
    extra: Partial<ErreurApi> = {},
  ) {
    super({ statusCode: statut, code, message, ...extra } satisfies ErreurApi, statut);
  }
}

/** Trop de tentatives : le filtre FiltreTropDeTentatives ajoute l'en-tête Retry-After. */
export class TropDeTentatives extends ErreurMetier {
  readonly reessayerDansSecondes: number;

  constructor(resteMs: number) {
    const secondes = Math.max(1, Math.ceil(resteMs / 1000));
    super(
      HttpStatus.TOO_MANY_REQUESTS,
      'TROP_DE_TENTATIVES',
      'Trop de tentatives. Réessayez plus tard.',
      { reessayerDansSecondes: secondes },
    );
    this.reessayerDansSecondes = secondes;
  }
}
