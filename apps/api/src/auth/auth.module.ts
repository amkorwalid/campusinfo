import { Module } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { DossiersModule } from '../dossiers/dossiers.module.ts';
import { REDIS } from '../infra/infra.module.ts';
import { AuthController } from './auth.controller.ts';
import { AuthService } from './auth.service.ts';
import { JetonsCompte } from './jetons-compte.service.ts';
import { CompteursRedis, STOCKAGE_COMPTEURS } from './limiteur/compteurs.ts';
import { Limiteur } from './limiteur/limiteur.ts';
import { SessionsService } from './sessions.service.ts';

@Module({
  imports: [DossiersModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionsService,
    JetonsCompte,
    Limiteur,
    {
      provide: STOCKAGE_COMPTEURS,
      inject: [REDIS],
      useFactory: (redis: Redis) => new CompteursRedis(redis),
    },
  ],
  exports: [JetonsCompte, Limiteur],
})
export class AuthModule {}
