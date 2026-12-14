import { describe, expect, it } from 'vitest';
import { creerClientApi, messageErreur } from './api';

type Appel = { url: string; init: RequestInit | undefined };

/** Faux fetch : répond selon la liste, dans l'ordre, et garde les appels. */
const fauxFetch = (reponses: { status: number; corps?: unknown }[]) => {
  const appels: Appel[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    appels.push({ url, init });
    const r = reponses.shift();
    if (!r) throw new Error('appel inattendu');
    return new Response(r.corps === undefined ? null : JSON.stringify(r.corps), {
      status: r.status,
    });
  }) as unknown as typeof fetch;
  return { f, appels };
};

const expiree = { status: 401, corps: { statusCode: 401, code: 'NON_AUTHENTIFIE', message: '' } };

describe('creerClientApi', () => {
  it('envoie les cookies et le corps JSON', async () => {
    const { f, appels } = fauxFetch([{ status: 200, corps: { ok: true } }]);
    const resultat = await creerClientApi('http://api', f)('/auth/connexion', {
      methode: 'POST',
      corps: { email: 'a@b.test' },
    });
    expect(resultat).toEqual({ ok: true, statut: 200, donnees: { ok: true } });
    expect(appels[0]!.init).toMatchObject({
      method: 'POST',
      credentials: 'include',
      body: '{"email":"a@b.test"}',
    });
  });

  it('sur une session expirée : rafraîchit une fois puis rejoue la requête', async () => {
    const { f, appels } = fauxFetch([expiree, { status: 200 }, { status: 200, corps: { id: 1 } }]);
    const resultat = await creerClientApi('http://api', f)('/auth/moi');
    expect(resultat).toMatchObject({ ok: true, donnees: { id: 1 } });
    expect(appels.map((a) => a.url)).toEqual([
      'http://api/auth/moi',
      'http://api/auth/rafraichir',
      'http://api/auth/moi',
    ]);
  });

  it('si le rafraîchissement échoue : renvoie le 401 sans boucler', async () => {
    const { f, appels } = fauxFetch([expiree, { status: 401 }]);
    const resultat = await creerClientApi('http://api', f)('/auth/moi');
    expect(resultat).toMatchObject({ ok: false, statut: 401 });
    expect(appels).toHaveLength(2);
  });

  it('ne rafraîchit pas pour un 401 qui n’est pas une session expirée (mauvais mot de passe)', async () => {
    const { f, appels } = fauxFetch([
      { status: 401, corps: { statusCode: 401, code: 'IDENTIFIANTS_INVALIDES', message: '' } },
    ]);
    const resultat = await creerClientApi('http://api', f)('/auth/connexion', { methode: 'POST' });
    expect(resultat).toMatchObject({ ok: false, erreur: { code: 'IDENTIFIANTS_INVALIDES' } });
    expect(appels).toHaveLength(1);
  });

  it('regroupe les rafraîchissements simultanés en un seul', async () => {
    const { f, appels } = fauxFetch([
      expiree,
      expiree,
      { status: 200 },
      { status: 200, corps: 1 },
      { status: 200, corps: 2 },
    ]);
    const appeler = creerClientApi('http://api', f);
    await Promise.all([appeler('/dossiers'), appeler('/auth/moi')]);
    expect(appels.filter((a) => a.url.endsWith('/auth/rafraichir'))).toHaveLength(1);
  });

  it('API injoignable : statut 0', async () => {
    const enPanne = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(await creerClientApi('http://api', enPanne)('/auth/moi')).toEqual({
      ok: false,
      statut: 0,
      erreur: null,
    });
  });
});

describe('messageErreur', () => {
  it('traduit le code, les champs invalides et l’attente', () => {
    const erreur = (corps: object, statut = 400) =>
      ({ ok: false, statut, erreur: { statusCode: statut, message: '', ...corps } }) as never;
    expect(messageErreur(erreur({ code: 'IDENTIFIANTS_INVALIDES' }, 401))).toBe(
      'Email ou mot de passe incorrect.',
    );
    expect(
      messageErreur(erreur({ code: 'DONNEES_INVALIDES', champs: ['motDePasse'] }), {
        motDePasse: 'Mot de passe',
      }),
    ).toBe('Vérifiez : Mot de passe.');
    expect(
      messageErreur(erreur({ code: 'TROP_DE_TENTATIVES', reessayerDansSecondes: 600 }, 429)),
    ).toBe('Trop de tentatives. Réessayez dans 10 minutes.');
    expect(messageErreur({ ok: false, statut: 0, erreur: null })).toMatch(/indisponible/);
  });
});
