import { HeadBucketCommand, type S3Client } from '@aws-sdk/client-s3';
import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { CONFIG, type Config } from '../config/config.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { REDIS, S3 } from '../infra/infra.module.ts';

export type EtatService = 'ok' | 'erreur';

export interface Sante {
  statut: 'ok' | 'degrade';
  services: { postgres: EtatService; redis: EtatService; stockage: EtatService };
}

const DELAI_MS = 2_000;

const sonder = async (verification: () => Promise<unknown>): Promise<EtatService> => {
  try {
    await Promise.race([
      verification(),
      new Promise((_, rejeter) => setTimeout(() => rejeter(new Error('délai dépassé')), DELAI_MS)),
    ]);
    return 'ok';
  } catch {
    return 'erreur';
  }
};

@Injectable()
export class SanteService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(S3) private readonly s3: S3Client,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async verifier(): Promise<Sante> {
    const [postgres, redis, stockage] = await Promise.all([
      sonder(() => this.prisma.$queryRaw`SELECT 1`),
      sonder(async () => {
        if (this.redis.status === 'wait') await this.redis.connect();
        return this.redis.ping();
      }),
      sonder(() => this.s3.send(new HeadBucketCommand({ Bucket: this.config.S3_BUCKET }))),
    ]);
    const services = { postgres, redis, stockage };
    const statut = Object.values(services).every((etat) => etat === 'ok') ? 'ok' : 'degrade';
    return { statut, services };
  }
}
