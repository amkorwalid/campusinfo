import { Controller, Get, Header, Ip, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Roles, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { valider } from '../commun/validation.ts';
import { AuditService, schemaFiltreAudit } from './audit.service.ts';
import { ExportsService } from './exports.service.ts';
import { PilotageService } from './pilotage.service.ts';

const NOM = (n: string) =>
  `attachment; filename="${n}-${new Date().toISOString().slice(0, 10)}.csv"`;

/** Journal d'audit, tableau de pilotage et exports : réservés à l'administrateur. */
@Controller('admin')
@Roles('ADMINISTRATEUR')
export class AuditController {
  constructor(
    private readonly audit: AuditService,
    private readonly pilotage: PilotageService,
    private readonly exports: ExportsService,
  ) {}

  @Get('audit')
  lister(@Query() requete: unknown) {
    return this.audit.lister(valider(schemaFiltreAudit, requete));
  }

  @Get('audit/filtres')
  filtres() {
    return this.audit.valeursFiltres();
  }

  @Get('pilotage')
  tableauDeBord() {
    return this.pilotage.tableauDeBord();
  }

  @Get('exports/dossiers.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async dossiers(
    @UtilisateurCourant() u: UtilisateurConnecte,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Content-Disposition', NOM('dossiers'));
    return this.exports.dossiers(u.id, ip);
  }

  @Get('exports/factures.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async factures(
    @UtilisateurCourant() u: UtilisateurConnecte,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Content-Disposition', NOM('factures'));
    return this.exports.factures(u.id, ip);
  }

  @Get('exports/paiements.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async paiements(
    @UtilisateurCourant() u: UtilisateurConnecte,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Content-Disposition', NOM('paiements'));
    return this.exports.paiements(u.id, ip);
  }

  @Get('exports/journal.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async journal(
    @Query() requete: unknown,
    @UtilisateurCourant() u: UtilisateurConnecte,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { limite: _l, avant: _a, ...filtre } = valider(schemaFiltreAudit, requete);
    res.setHeader('Content-Disposition', NOM('journal'));
    return this.exports.journal(filtre, u.id, ip);
  }
}
