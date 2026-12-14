import type { INestApplication } from '@nestjs/common';
import type { Config } from './config/config.ts';

/** Réglages communs à main.ts et aux tests HTTP. */
export const configurerApp = (app: INestApplication, config: Pick<Config, 'WEB_URL'>): void => {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.WEB_URL, credentials: true });
  app.enableShutdownHooks();
};
