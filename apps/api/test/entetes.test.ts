// Phase 10 : en-têtes de sécurité HTTP posés sur toutes les réponses de l'API.
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AppTest, demarrerAppTest } from './app-test.ts';

let t: AppTest;
beforeAll(async () => {
  t = await demarrerAppTest();
});
afterAll(() => t.app.close());

describe('en-têtes de sécurité', () => {
  it.each([
    ['route publique', '/api/sante'],
    ['route protégée refusée (401)', '/api/moi'],
    ['route inconnue (404)', '/api/inexistante'],
  ])('%s : en-têtes présents, aucune signature du serveur', async (_nom, chemin) => {
    const r = await request(t.app.getHttpServer()).get(chemin);
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-frame-options']).toBe('DENY');
    expect(r.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(r.headers['content-security-policy']).toContain("default-src 'none'");
    expect(r.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(r.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(r.headers['permissions-policy']).toContain('camera=()');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });

  it('les réponses de l’API ne sont jamais mises en cache par un intermédiaire', async () => {
    const r = await request(t.app.getHttpServer()).get('/api/sante');
    expect(r.headers['cache-control']).toBe('no-store');
  });

  it('pas de HSTS hors production (le développement est en HTTP)', async () => {
    const r = await request(t.app.getHttpServer()).get('/api/sante');
    expect(r.headers['strict-transport-security']).toBeUndefined();
  });
});
