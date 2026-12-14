import { Module } from '@nestjs/common';
import { AuditModule } from './audit/audit.module.ts';
import { AuthModule } from './auth/auth.module.ts';
import { AutorisationModule } from './autorisation/autorisation.module.ts';
import { BilanModule } from './bilan/bilan.module.ts';
import { CandidaturesModule } from './candidatures/candidatures.module.ts';
import { CatalogueModule } from './catalogue/catalogue.module.ts';
import { ConfigModule } from './config/config.module.ts';
import { FacturationModule } from './facturation/facturation.module.ts';
import { DocumentsModule } from './documents/documents.module.ts';
import { DossiersModule } from './dossiers/dossiers.module.ts';
import { InfraModule } from './infra/infra.module.ts';
import { NotificationsModule } from './notifications/notifications.module.ts';
import { MessagerieModule } from './messagerie/messagerie.module.ts';
import { MoiModule } from './moi/moi.module.ts';
import { SanteModule } from './sante/sante.module.ts';
import { StockageModule } from './stockage/stockage.module.ts';
import { RendezVousModule } from './rendez-vous/rendez-vous.module.ts';
import { SejourModule } from './sejour/sejour.module.ts';
import { SiteModule } from './site/site.module.ts';
import { SupervisionModule } from './supervision/supervision.module.ts';
import { TachesModule } from './taches/taches.module.ts';
import { UtilisateursModule } from './utilisateurs/utilisateurs.module.ts';
import { VisaModule } from './visa/visa.module.ts';

@Module({
  imports: [
    ConfigModule,
    InfraModule,
    NotificationsModule,
    StockageModule,
    AutorisationModule,
    AuthModule,
    DossiersModule,
    CatalogueModule,
    DocumentsModule,
    CandidaturesModule,
    VisaModule,
    SejourModule,
    FacturationModule,
    BilanModule,
    MoiModule,
    MessagerieModule,
    RendezVousModule,
    TachesModule,
    SupervisionModule,
    AuditModule,
    SiteModule,
    UtilisateursModule,
    SanteModule,
  ],
})
export class AppModule {}
