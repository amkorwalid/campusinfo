import { FILES, type JobRecu, OPTIONS_JOB_PAR_DEFAUT } from '@campusinfo/shared';
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { REDIS } from '../infra/infra.module.ts';

export const FILE_RECUS = Symbol('FILE_RECUS');

/** Place la génération d'un reçu dans la file : le worker produit le PDF, jamais la requête HTTP. */
export interface FileRecus {
  planifier(paiementId: string): Promise<void>;
}

@Injectable()
export class FileRecusBullmq implements FileRecus, OnModuleDestroy {
  private readonly file: Queue<JobRecu>;

  constructor(@Inject(REDIS) redis: Redis) {
    this.file = new Queue<JobRecu>(FILES.RECUS, {
      connection: redis,
      defaultJobOptions: OPTIONS_JOB_PAR_DEFAUT,
    });
    this.file.on('error', () => undefined); // l'échec d'un ajout est journalisé par l'appelant
  }

  async planifier(paiementId: string): Promise<void> {
    // Un identifiant de job par paiement : une demande répétée ne génère pas deux reçus en parallèle.
    await this.file.add('recu', { paiementId }, { jobId: `recu-${paiementId}-${Date.now()}` });
  }

  async onModuleDestroy(): Promise<void> {
    await this.file.close();
  }
}
