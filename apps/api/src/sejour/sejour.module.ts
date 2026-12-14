import { Module } from '@nestjs/common';
import { SejourController } from './sejour.controller.ts';
import { SejourService } from './sejour.service.ts';

@Module({ controllers: [SejourController], providers: [SejourService] })
export class SejourModule {}
