import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { valider } from '../commun/validation.ts';
import { schemaTache, schemaTacheModif, TachesService } from './taches.service.ts';

@Controller()
@Roles('CONSEILLER')
export class TachesController {
  constructor(private readonly taches: TachesService) {}

  @Get('taches')
  lister(@UtilisateurCourant() u: UtilisateurConnecte, @Query('terminees') terminees?: string) {
    return this.taches.lister(u, terminees === 'true');
  }

  @Get('dossiers/:dossierId/taches')
  @UseGuards(AccesDossierGuard)
  duDossier(@Param('dossierId') dossierId: string) {
    return this.taches.listerDuDossier(dossierId);
  }

  @Post('dossiers/:dossierId/taches')
  @UseGuards(AccesDossierGuard)
  @HttpCode(HttpStatus.CREATED)
  creer(
    @Param('dossierId') dossierId: string,
    @Body() corps: unknown,
    @UtilisateurCourant() u: UtilisateurConnecte,
  ) {
    return this.taches.creer(dossierId, valider(schemaTache, corps), u);
  }

  @Patch('taches/:id')
  modifier(
    @Param('id') id: string,
    @Body() corps: unknown,
    @UtilisateurCourant() u: UtilisateurConnecte,
  ) {
    return this.taches.modifier(identifiantOu404(id, 'Tâche'), valider(schemaTacheModif, corps), u);
  }

  @Delete('taches/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async supprimer(@Param('id') id: string, @UtilisateurCourant() u: UtilisateurConnecte) {
    await this.taches.supprimer(identifiantOu404(id, 'Tâche'), u);
  }
}
