import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.ts';
import { RendezVousController } from './rendez-vous.controller.ts';
import { RendezVousService } from './rendez-vous.service.ts';

@Module({
  imports: [AuthModule],
  controllers: [RendezVousController],
  providers: [RendezVousService],
})
export class RendezVousModule {}
