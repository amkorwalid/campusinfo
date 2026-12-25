import { FILES, type JobEmail, OPTIONS_JOB_PAR_DEFAUT } from '@campusinfo/shared';
import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { REDIS } from '../infra/infra.module.ts';

export const FILE_EMAILS = Symbol('FILE_EMAILS');

/** Place les emails dans la file : le worker les envoie, jamais la requête HTTP. */
export interface FileEmails {
  /**
   * `contientJeton` : l'email porte un lien d'activation ou de réinitialisation. Le job est alors
   * supprimé de Redis dès qu'il est envoyé, pour que le jeton n'y reste pas.
   */
  planifier(nom: string, job: JobEmail, options?: { contientJeton?: boolean }): Promise<void>;
}

@Injectable()
export class FileEmailsBullmq implements FileEmails, OnModuleDestroy {
  private readonly logger = new Logger('FileEmails');
  private readonly file: Queue<JobEmail>;

  constructor(@Inject(REDIS) redis: Redis) {
    this.file = new Queue<JobEmail>(FILES.EMAILS, {
      connection: redis,
      defaultJobOptions: OPTIONS_JOB_PAR_DEFAUT,
    });
    // Sans écouteur, une erreur Redis arrêterait le processus. Le message ne contient pas de donnée personnelle.
    this.file.on('error', (erreur) => this.logger.error(`File d'emails : ${erreur.message}`));
  }

  async planifier(nom: string, job: JobEmail, options: { contientJeton?: boolean } = {}) {
    await this.file.add(nom, job, options.contientJeton ? { removeOnComplete: true } : undefined);
  }

  async onModuleDestroy(): Promise<void> {
    await this.file.close();
  }
}

/**
 * Place un email qui porte un jeton. Si Redis ne répond pas, la demande reste valable (l'utilisateur
 * peut redemander l'email) : on journalise sans donnée personnelle et on ne fait pas échouer la requête.
 */
export const planifierEmailAvecJeton = async (
  file: FileEmails,
  logger: Logger,
  nom: string,
  job: JobEmail,
): Promise<void> => {
  try {
    await file.planifier(nom, job, { contientJeton: true });
  } catch (erreur) {
    logger.error(`Email « ${nom} » non placé dans la file : ${(erreur as Error).message}`);
  }
};

/**
 * Place un email sans jeton (notification d'un événement du dossier). Si Redis ne répond pas,
 * l'événement qui l'a provoqué a déjà eu lieu : on journalise sans donnée personnelle et la requête réussit.
 */
export const planifierEmail = async (
  file: FileEmails,
  logger: Logger,
  nom: string,
  job: JobEmail,
): Promise<void> => {
  try {
    await file.planifier(nom, job);
  } catch (erreur) {
    logger.error(`Email « ${nom} » non placé dans la file : ${(erreur as Error).message}`);
  }
};
