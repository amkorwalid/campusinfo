import { Global, Module } from '@nestjs/common';
import { FichiersDossier } from './fichiers-dossier.ts';
import { STOCKAGE } from './stockage.ts';
import { StockageS3 } from './stockage-s3.ts';

@Global()
@Module({
  providers: [{ provide: STOCKAGE, useClass: StockageS3 }, FichiersDossier],
  exports: [STOCKAGE, FichiersDossier],
})
export class StockageModule {}
