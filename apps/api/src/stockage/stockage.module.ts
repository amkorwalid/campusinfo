import { Global, Module } from '@nestjs/common';
import { STOCKAGE } from './stockage.ts';
import { StockageS3 } from './stockage-s3.ts';

@Global()
@Module({
  providers: [{ provide: STOCKAGE, useClass: StockageS3 }],
  exports: [STOCKAGE],
})
export class StockageModule {}
