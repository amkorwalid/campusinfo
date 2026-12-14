import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.ts';
import { AutorisationModule } from './autorisation/autorisation.module.ts';
import { ConfigModule } from './config/config.module.ts';
import { DossiersModule } from './dossiers/dossiers.module.ts';
import { InfraModule } from './infra/infra.module.ts';
import { NotificationsModule } from './notifications/notifications.module.ts';
import { SanteModule } from './sante/sante.module.ts';
import { UtilisateursModule } from './utilisateurs/utilisateurs.module.ts';

@Module({
  imports: [
    ConfigModule,
    InfraModule,
    NotificationsModule,
    AutorisationModule,
    AuthModule,
    DossiersModule,
    UtilisateursModule,
    SanteModule,
  ],
})
export class AppModule {}
