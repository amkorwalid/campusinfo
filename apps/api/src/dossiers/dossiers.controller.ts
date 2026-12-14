import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AccesDossierGuard } from '../autorisation/acces-dossier.guard.ts';
import { UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { type DossierVu, DossierService } from './dossier.service.ts';

@Controller('dossiers')
export class DossiersController {
  constructor(private readonly dossiers: DossierService) {}

  /** Filtré selon le rôle : chacun ne reçoit que les dossiers auxquels il a accès. */
  @Get()
  lister(@UtilisateurCourant() utilisateur: UtilisateurConnecte): Promise<DossierVu[]> {
    return this.dossiers.lister(utilisateur);
  }

  @Get(':dossierId')
  @UseGuards(AccesDossierGuard)
  lire(@Param('dossierId') dossierId: string): Promise<DossierVu> {
    return this.dossiers.lire(dossierId);
  }
}
