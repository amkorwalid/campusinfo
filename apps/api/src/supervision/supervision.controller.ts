import { Controller, Get, HttpCode, HttpStatus, Inject, Param, Post } from '@nestjs/common';
import { Roles } from '../autorisation/decorateurs.ts';
import { SUPERVISION, type Supervision } from './supervision.service.ts';

/** Jobs en échec (emails, WhatsApp, reçus) : réservé à l'administrateur. */
@Controller('admin/jobs-en-echec')
@Roles('ADMINISTRATEUR')
export class SupervisionController {
  constructor(@Inject(SUPERVISION) private readonly supervision: Supervision) {}

  @Get()
  lister() {
    return this.supervision.jobsEnEchec();
  }

  @Post(':file/:id/relance')
  @HttpCode(HttpStatus.ACCEPTED)
  async relancer(@Param('file') file: string, @Param('id') id: string) {
    await this.supervision.relancer(file, id);
  }
}
