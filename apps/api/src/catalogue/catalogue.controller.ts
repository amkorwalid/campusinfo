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
} from '@nestjs/common';
import { Public, Roles } from '../autorisation/decorateurs.ts';
import { identifiantOu404 } from '../commun/identifiant.ts';
import { valider } from '../commun/validation.ts';
import { CatalogueService } from './catalogue.service.ts';
import {
  schemaDocumentRequis,
  schemaDocumentRequisModif,
  schemaFiltreProgrammes,
  schemaPays,
  schemaPaysModif,
  schemaProgramme,
  schemaProgrammeModif,
  schemaUniversite,
  schemaUniversiteModif,
} from './schemas.ts';

/**
 * Catalogue. La consultation est publique (site public, phase 8) ; toute modification est réservée
 * à l'administrateur : `@Roles('ADMINISTRATEUR')` sur chaque route d'écriture.
 */
@Controller('catalogue')
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get('pays')
  @Public()
  listerPays() {
    return this.catalogue.listerPays();
  }

  @Get('pays/:paysId/universites')
  @Public()
  universites(@Param('paysId') paysId: string) {
    return this.catalogue.listerUniversites(identifiantOu404(paysId, 'Pays'));
  }

  @Get('pays/:paysId/documents-requis')
  @Public()
  documentsRequis(@Param('paysId') paysId: string) {
    return this.catalogue.listerDocumentsRequis(identifiantOu404(paysId, 'Pays'));
  }

  @Get('programmes')
  @Public()
  programmes(@Query() requete: unknown) {
    return this.catalogue.listerProgrammes(valider(schemaFiltreProgrammes, requete));
  }

  @Post('pays')
  @Roles('ADMINISTRATEUR')
  creerPays(@Body() corps: unknown) {
    return this.catalogue.creerPays(valider(schemaPays, corps));
  }

  @Patch('pays/:id')
  @Roles('ADMINISTRATEUR')
  modifierPays(@Param('id') id: string, @Body() corps: unknown) {
    return this.catalogue.modifierPays(
      identifiantOu404(id, 'Pays'),
      valider(schemaPaysModif, corps),
    );
  }

  @Delete('pays/:id')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.NO_CONTENT)
  async supprimerPays(@Param('id') id: string) {
    await this.catalogue.supprimerPays(identifiantOu404(id, 'Pays'));
  }

  @Post('universites')
  @Roles('ADMINISTRATEUR')
  creerUniversite(@Body() corps: unknown) {
    return this.catalogue.creerUniversite(valider(schemaUniversite, corps));
  }

  @Patch('universites/:id')
  @Roles('ADMINISTRATEUR')
  modifierUniversite(@Param('id') id: string, @Body() corps: unknown) {
    return this.catalogue.modifierUniversite(
      identifiantOu404(id, 'Université'),
      valider(schemaUniversiteModif, corps),
    );
  }

  @Delete('universites/:id')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.NO_CONTENT)
  async supprimerUniversite(@Param('id') id: string) {
    await this.catalogue.supprimerUniversite(identifiantOu404(id, 'Université'));
  }

  @Post('programmes')
  @Roles('ADMINISTRATEUR')
  creerProgramme(@Body() corps: unknown) {
    return this.catalogue.creerProgramme(valider(schemaProgramme, corps));
  }

  @Patch('programmes/:id')
  @Roles('ADMINISTRATEUR')
  modifierProgramme(@Param('id') id: string, @Body() corps: unknown) {
    return this.catalogue.modifierProgramme(
      identifiantOu404(id, 'Programme'),
      valider(schemaProgrammeModif, corps),
    );
  }

  @Delete('programmes/:id')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.NO_CONTENT)
  async supprimerProgramme(@Param('id') id: string) {
    await this.catalogue.supprimerProgramme(identifiantOu404(id, 'Programme'));
  }

  @Post('pays/:paysId/documents-requis')
  @Roles('ADMINISTRATEUR')
  creerDocumentRequis(@Param('paysId') paysId: string, @Body() corps: unknown) {
    return this.catalogue.creerDocumentRequis(
      identifiantOu404(paysId, 'Pays'),
      valider(schemaDocumentRequis, corps),
    );
  }

  @Patch('documents-requis/:id')
  @Roles('ADMINISTRATEUR')
  modifierDocumentRequis(@Param('id') id: string, @Body() corps: unknown) {
    return this.catalogue.modifierDocumentRequis(
      identifiantOu404(id, 'Document requis'),
      valider(schemaDocumentRequisModif, corps),
    );
  }

  @Delete('documents-requis/:id')
  @Roles('ADMINISTRATEUR')
  @HttpCode(HttpStatus.NO_CONTENT)
  async supprimerDocumentRequis(@Param('id') id: string) {
    await this.catalogue.supprimerDocumentRequis(identifiantOu404(id, 'Document requis'));
  }
}
