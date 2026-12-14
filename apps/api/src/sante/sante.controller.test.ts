import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { configurerApp } from '../app.ts';
import { SanteController } from './sante.controller.ts';
import { type Sante, SanteService } from './sante.service.ts';

const demarrer = async (resultat: Sante): Promise<INestApplication> => {
  const module = await Test.createTestingModule({
    controllers: [SanteController],
    providers: [{ provide: SanteService, useValue: { verifier: async () => resultat } }],
  }).compile();
  const app = module.createNestApplication();
  configurerApp(app, { WEB_URL: 'http://localhost:3000' });
  await app.init();
  return app;
};

let app: INestApplication | undefined;
afterEach(() => app?.close());

describe('GET /api/sante', () => {
  it('répond 200 quand toutes les dépendances répondent', async () => {
    const sante: Sante = {
      statut: 'ok',
      services: { postgres: 'ok', redis: 'ok', stockage: 'ok' },
    };
    app = await demarrer(sante);
    const reponse = await request(app.getHttpServer()).get('/api/sante');
    expect(reponse.status).toBe(200);
    expect(reponse.body).toEqual(sante);
  });

  it('répond 503 quand une dépendance ne répond pas', async () => {
    const sante: Sante = {
      statut: 'degrade',
      services: { postgres: 'ok', redis: 'erreur', stockage: 'ok' },
    };
    app = await demarrer(sante);
    const reponse = await request(app.getHttpServer()).get('/api/sante');
    expect(reponse.status).toBe(503);
    expect(reponse.body.services.redis).toBe('erreur');
  });
});
