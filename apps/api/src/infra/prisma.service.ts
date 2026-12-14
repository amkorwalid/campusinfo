import { prismaClientOptions, PrismaClient } from '@campusinfo/db';
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { CONFIG, type Config } from '../config/config.ts';

/** Client Prisma unique de l'API. Les services l'injectent : `this.prisma.dossier.findMany()`. */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(CONFIG) config: Config) {
    super(prismaClientOptions(config.DATABASE_URL));
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
