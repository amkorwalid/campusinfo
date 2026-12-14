import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Public, Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { valider } from '../commun/validation.ts';
import {
  schemaContenu,
  schemaTemoignage,
  schemaTemoignageModif,
  SiteService,
} from './site.service.ts';

@Controller('site')
export class SiteController {
  constructor(private readonly site: SiteService) {}

  // ---------- Public ----------

  @Get('contenu')
  @Public()
  contenu() {
    return this.site.lireContenu();
  }

  @Get('temoignages')
  @Public()
  temoignages() {
    return this.site.listerPublies();
  }

  // ---------- Administrateur ----------

  @Put('contenu')
  @Roles('ADMINISTRATEUR')
  modifierContenu(
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.site.modifierContenu(valider(schemaContenu, corps).valeurs, acteur.id, ip);
  }

  @Get('admin/temoignages')
  @Roles('ADMINISTRATEUR')
  tous() {
    return this.site.listerTous();
  }

  @Post('admin/temoignages')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.CREATED)
  creer(
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.site.creerTemoignage(valider(schemaTemoignage, corps), acteur.id, ip);
  }

  @Patch('admin/temoignages/:id')
  @Roles('ADMINISTRATEUR')
  modifier(
    @Param('id') id: string,
    @Body() corps: unknown,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    return this.site.modifierTemoignage(
      identifiantOu404(id, 'Témoignage'),
      valider(schemaTemoignageModif, corps),
      acteur.id,
      ip,
    );
  }

  @Delete('admin/temoignages/:id')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.NO_CONTENT)
  async supprimer(
    @Param('id') id: string,
    @UtilisateurCourant() acteur: UtilisateurConnecte,
    @Ip() ip: string,
  ) {
    await this.site.supprimerTemoignage(identifiantOu404(id, 'Témoignage'), acteur.id, ip);
  }
}
