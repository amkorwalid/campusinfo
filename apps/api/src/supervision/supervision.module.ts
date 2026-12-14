import { Module } from '@nestjs/common';
import { SupervisionController } from './supervision.controller.ts';
import { SUPERVISION, SupervisionBullmq } from './supervision.service.ts';

@Module({
  controllers: [SupervisionController],
  providers: [{ provide: SUPERVISION, useClass: SupervisionBullmq }],
})
export class SupervisionModule {}
