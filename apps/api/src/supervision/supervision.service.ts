import { FILES } from '@campusinfo/shared';
import { HttpStatus, Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { ErreurMetier } from '../commun/erreurs.ts';
import { REDIS } from '../infra/infra.module.ts';

export interface JobEnEchec {
  file: string;
  id: string;
  nom: string;
  tentatives: number;
  /** Message d'erreur du dernier essai. Jamais le contenu du job : il porte des données personnelles. */
  raison: string;
  date: string | null;
}

/** Accès aux files pour les jobs en échec : visibles et relançables par l'administrateur. */
export interface Supervision {
  jobsEnEchec(): Promise<JobEnEchec[]>;
  relancer(file: string, id: string): Promise<void>;
}
export const SUPERVISION = Symbol('SUPERVISION');

@Injectable()
export class SupervisionBullmq implements Supervision, OnModuleDestroy {
  private readonly files: Record<string, Queue>;

  constructor(@Inject(REDIS) redis: Redis) {
    this.files = Object.fromEntries(
      Object.values(FILES).map((nom) => {
        const file = new Queue(nom, { connection: redis });
        file.on('error', () => undefined);
        return [nom, file];
      }),
    );
  }

  async jobsEnEchec(): Promise<JobEnEchec[]> {
    const resultats = await Promise.all(
      Object.entries(this.files).map(async ([file, queue]) =>
        (await queue.getFailed(0, 99)).map((job) => ({
          file,
          id: job.id ?? '',
          nom: job.name,
          tentatives: job.attemptsMade,
          raison: job.failedReason ?? '',
          date: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
        })),
      ),
    );
    return resultats.flat().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  }

  async relancer(file: string, id: string): Promise<void> {
    const job = await this.files[file]?.getJob(id);
    if (!job) throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Job introuvable');
    await job.retry('failed');
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(Object.values(this.files).map((f) => f.close()));
  }
}
