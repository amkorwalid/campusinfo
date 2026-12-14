import { FILES, type JobWhatsapp, OPTIONS_JOB_PAR_DEFAUT } from '@campusinfo/shared';
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { REDIS } from '../infra/infra.module.ts';

export const FILE_WHATSAPP = Symbol('FILE_WHATSAPP');

/** Messages WhatsApp : placés dans la file, envoyés par le worker et seulement si WHATSAPP_ACTIVE. */
export interface FileWhatsapp {
  planifier(job: JobWhatsapp): Promise<void>;
}

@Injectable()
export class FileWhatsappBullmq implements FileWhatsapp, OnModuleDestroy {
  private readonly file: Queue<JobWhatsapp>;

  constructor(@Inject(REDIS) redis: Redis) {
    this.file = new Queue<JobWhatsapp>(FILES.WHATSAPP, {
      connection: redis,
      defaultJobOptions: OPTIONS_JOB_PAR_DEFAUT,
    });
    this.file.on('error', () => undefined);
  }

  async planifier(job: JobWhatsapp): Promise<void> {
    await this.file.add('whatsapp', job);
  }

  async onModuleDestroy(): Promise<void> {
    await this.file.close();
  }
}
