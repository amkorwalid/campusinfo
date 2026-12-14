import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { valider } from '../commun/validation.ts';
import {
  schemaCompteEquipe,
  schemaFiltreUtilisateurs,
  schemaStatutCompte,
  UtilisateursService,
} from './utilisateurs.service.ts';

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

  @Get()
  lister(@Query() requete: unknown) {
    return this.utilisateurs.lister(valider(schemaFiltreUtilisateurs, requete));
  }

  @Patch(':id')
  changerStatut(
    @Param('id') id: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.utilisateurs.changerStatut(
      identifiantOu404(id, 'Utilisateur'),
      valider(schemaStatutCompte, corps).statutCompte,
      acteur,
      ip,
    );
  }
}
