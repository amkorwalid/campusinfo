import { Global, Module } from '@nestjs/common';
import { CONFIG, chargerConfig } from './config.ts';

@Global()
@Module({
  providers: [{ provide: CONFIG, useFactory: () => chargerConfig() }],
  exports: [CONFIG],
})
export class ConfigModule {}
