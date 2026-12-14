import { Body, Controller, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { valider } from '../commun/validation.ts';
import { schemaCompteEquipe, UtilisateursService } from './utilisateurs.service.ts';

/** Gestion des comptes : réservée à l'administrateur. */
@Controller('utilisateurs')
@Roles('ADMINISTRATEUR')
export class UtilisateursController {
  constructor(private readonly utilisateurs: UtilisateursService) {}

  /** Crée un compte conseiller ou administrateur et envoie l'invitation. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  creer(
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.utilisateurs.creerCompteEquipe(valider(schemaCompteEquipe, corps), acteur, ip);
  }
}
