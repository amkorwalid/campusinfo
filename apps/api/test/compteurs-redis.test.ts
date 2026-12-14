// Compteurs du limiteur sur un vrai Redis (docker compose en local, service redis en CI).
import { randomUUID } from 'node:crypto';
import { Redis } from 'ioredis';
import { afterAll, describe, expect, it } from 'vitest';
import { CompteursRedis } from '../src/auth/limiteur/compteurs.ts';
import { lireEnvTest } from './env.ts';

const redis = new Redis(lireEnvTest().redisUrl, { maxRetriesPerRequest: 1 });
const compteurs = new CompteursRedis(redis);
const prefixe = `test:${randomUUID()}`;

afterAll(async () => {
  const cles = await redis.keys(`${prefixe}:*`);
  if (cles.length) await redis.del(...cles);
  redis.disconnect();
});

describe('CompteursRedis', () => {
  it('incrémente dans une fenêtre posée au premier incrément', async () => {
    const cle = `${prefixe}:a`;
    expect(await compteurs.lire(cle)).toEqual({ total: 0, resteMs: 0 });
    const premier = await compteurs.incrementer(cle, 60_000);
    expect(premier.total).toBe(1);
    expect(premier.resteMs).toBeGreaterThan(59_000);
    await new Promise((r) => setTimeout(r, 20));
    const second = await compteurs.incrementer(cle, 60_000);
    expect(second.total).toBe(2);
    expect(second.resteMs).toBeLessThan(premier.resteMs); // la fenêtre n'est pas prolongée
    expect((await compteurs.lire(cle)).total).toBe(2);
  });

  it('expire à la fin de la fenêtre et s’efface', async () => {
    const cle = `${prefixe}:b`;
    await compteurs.incrementer(cle, 50);
    await new Promise((r) => setTimeout(r, 120));
    expect((await compteurs.lire(cle)).total).toBe(0);

    await compteurs.incrementer(cle, 60_000);
    await compteurs.effacer(cle);
    expect((await compteurs.lire(cle)).total).toBe(0);
  });
});
