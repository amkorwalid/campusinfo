import { Module } from '@nestjs/common';
import { AuditController } from './audit.controller.ts';
import { AuditService } from './audit.service.ts';
import { ExportsService } from './exports.service.ts';
import { PilotageService } from './pilotage.service.ts';

@Module({
  controllers: [AuditController],
  providers: [AuditService, PilotageService, ExportsService],
})
export class AuditModule {}
