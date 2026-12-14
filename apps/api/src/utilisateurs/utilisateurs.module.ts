import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.ts';
import { UtilisateursController } from './utilisateurs.controller.ts';
import { UtilisateursService } from './utilisateurs.service.ts';

@Module({
  imports: [AuthModule],
  controllers: [UtilisateursController],
  providers: [UtilisateursService],
})
export class UtilisateursModule {}
