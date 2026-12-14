import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthentificationGuard } from './authentification.guard.ts';
import { JetonsAcces } from './jeton-acces.ts';
import { RolesGuard } from './roles.guard.ts';

/**
 * Sécurisé par défaut : authentification puis rôles, sur toutes les routes (dans cet ordre).
 * L'accès au dossier se pose route par route avec AccesDossierGuard.
 */
@Global()
@Module({
  providers: [
    JetonsAcces,
    { provide: APP_GUARD, useClass: AuthentificationGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [JetonsAcces],
})
export class AutorisationModule {}
