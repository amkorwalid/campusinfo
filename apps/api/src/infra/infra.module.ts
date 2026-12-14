import { S3Client } from '@aws-sdk/client-s3';
import { Global, Inject, Module, type OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import { CONFIG, type Config } from '../config/config.ts';
import { PrismaService } from './prisma.service.ts';

export const REDIS = Symbol('REDIS');
export const S3 = Symbol('S3');

/** Connexions partagées : PostgreSQL (Prisma), Redis (file de jobs), stockage objet S3. */
@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: REDIS,
      inject: [CONFIG],
      useFactory: (config: Config) =>
        new Redis(config.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 }),
    },
    {
      provide: S3,
      inject: [CONFIG],
      useFactory: (config: Config) =>
        new S3Client({
          endpoint: config.S3_ENDPOINT,
          region: config.S3_REGION,
          forcePathStyle: config.S3_FORCE_PATH_STYLE,
          credentials: { accessKeyId: config.S3_ACCESS_KEY, secretAccessKey: config.S3_SECRET_KEY },
        }),
    },
  ],
  exports: [PrismaService, REDIS, S3],
})
export class InfraModule implements OnModuleDestroy {
  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(S3) private readonly s3: S3Client,
  ) {}

  onModuleDestroy(): void {
    this.redis.disconnect();
    this.s3.destroy();
  }
}
