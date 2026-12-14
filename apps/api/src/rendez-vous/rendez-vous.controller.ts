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
} from '@nestjs/common';
import { Public, Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { valider } from '../commun/validation.ts';
import {
  RendezVousService,
  schemaChangementStatut,
  schemaDemandeEtudiant,
  schemaDemandePublique,
} from './rendez-vous.service.ts';

@Controller('rendez-vous')
export class RendezVousController {
  constructor(private readonly rendezVous: RendezVousService) {}

  /** Formulaire de rappel du site public : sans compte, avec consentement. */
  @Post('public')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  demandePublique(@Body() corps: unknown, @Ip() ip: string) {
    return this.rendezVous.demandePublique(valider(schemaDemandePublique, corps), ip);
  }

  @Post()
  @Roles('ETUDIANT')
  @HttpCode(HttpStatus.CREATED)
  demander(@Body() corps: unknown, @UtilisateurCourant() u: UtilisateurConnecte) {
    return this.rendezVous.demandeEtudiant(valider(schemaDemandeEtudiant, corps), u);
  }

  @Get()
  lister(@UtilisateurCourant() u: UtilisateurConnecte) {
    return this.rendezVous.lister(u);
  }

  /** Confirmer, honorer, marquer absent : conseiller ; annuler : étudiant propriétaire ou conseiller. */
  @Patch(':id')
  changer(
    @Param('id') id: string,
    @Body() corps: unknown,
    @UtilisateurCourant() u: UtilisateurConnecte,
  ) {
    return this.rendezVous.changerStatut(
      identifiantOu404(id, 'Rendez-vous'),
      valider(schemaChangementStatut, corps).statut,
      u,
    );
  }
}
