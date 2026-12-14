import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.ts';
import { InfraModule } from './infra/infra.module.ts';
import { SanteModule } from './sante/sante.module.ts';

@Module({
  imports: [ConfigModule, InfraModule, SanteModule],
})
export class AppModule {}
