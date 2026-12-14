import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import type { Express, NextFunction, Request, Response } from 'express';
import type { Config } from './config/config.ts';

/** Réglages communs à main.ts et aux tests HTTP. */
export const configurerApp = (
  app: INestApplication,
  config: Pick<Config, 'WEB_URL'> & Partial<Pick<Config, 'API_TRUST_PROXY' | 'NODE_ENV'>>,
): void => {
  app.setGlobalPrefix('api');
  // En-têtes de sécurité sur toutes les réponses, y compris les erreurs. L'API ne sert que du JSON :
  // la CSP interdit tout (aucun script, aucune image, aucun cadre).
  app.use((_req: Request, reponse: Response, suite: NextFunction) => {
    reponse.removeHeader('X-Powered-By');
    reponse.setHeader('X-Content-Type-Options', 'nosniff');
    reponse.setHeader('X-Frame-Options', 'DENY');
    reponse.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    reponse.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    reponse.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    reponse.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    // Des données personnelles : aucun intermédiaire ne doit les garder en cache.
    reponse.setHeader('Cache-Control', 'no-store');
    if (config.NODE_ENV === 'production') {
      reponse.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    suite();
  });
  app.enableCors({ origin: config.WEB_URL, credentials: true });
  // Les jetons de session voyagent dans des cookies httpOnly (voir auth/cookies.ts).
  app.use(cookieParser());
  // Derrière Nginx, req.ip doit être l'IP du client (limite de tentatives), pas celle du proxy.
  const express = app.getHttpAdapter().getInstance() as Express;
  express.disable('x-powered-by');
  express.set('trust proxy', config.API_TRUST_PROXY ?? 0);
  app.enableShutdownHooks();
};
