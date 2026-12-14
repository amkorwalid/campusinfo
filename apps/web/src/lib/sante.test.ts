import { describe, expect, it } from 'vitest';
import { lireSante } from './sante';

const reponse = (status: number, corps: unknown) =>
  (async () => new Response(JSON.stringify(corps), { status })) as unknown as typeof fetch;

describe('lireSante', () => {
  it('renvoie l’état donné par l’API, y compris en 503', async () => {
    const corps = {
      statut: 'degrade',
      services: { postgres: 'ok', redis: 'erreur', stockage: 'ok' },
    };
    expect(await lireSante('http://api', reponse(503, corps))).toEqual(corps);
  });

  it('renvoie « injoignable » si l’API ne répond pas', async () => {
    const enPanne = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(await lireSante('http://api', enPanne)).toEqual({ statut: 'injoignable' });
  });

  it('renvoie « injoignable » sans URL configurée', async () => {
    expect(await lireSante(undefined)).toEqual({ statut: 'injoignable' });
  });
});
