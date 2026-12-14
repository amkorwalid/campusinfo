import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import type { Express } from 'express';
import type { Config } from './config/config.ts';

/** Réglages communs à main.ts et aux tests HTTP. */
export const configurerApp = (
  app: INestApplication,
  config: Pick<Config, 'WEB_URL'> & Partial<Pick<Config, 'API_TRUST_PROXY'>>,
): void => {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.WEB_URL, credentials: true });
  // Les jetons de session voyagent dans des cookies httpOnly (voir auth/cookies.ts).
  app.use(cookieParser());
  // Derrière Nginx, req.ip doit être l'IP du client (limite de tentatives), pas celle du proxy.
  const express = app.getHttpAdapter().getInstance() as Express;
  express.set('trust proxy', config.API_TRUST_PROXY ?? 0);
  app.enableShutdownHooks();
};
