import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { DUREE_ACCES_SECONDES, JetonsAcces } from './jeton-acces.ts';

const jetons = new JetonsAcces({ JWT_SECRET: 'secret-de-test-assez-long-pour-hs256!!' });
const utilisateur = { id: '01938a1c-0000-7000-8000-000000000001', role: 'CONSEILLER' as const };

describe('JetonsAcces', () => {
  it('relit l’utilisateur d’un jeton valide', async () => {
    expect(await jetons.verifier(await jetons.signer(utilisateur))).toEqual(utilisateur);
  });

  it('refuse un jeton expiré', async () => {
    const ancien = new Date(Date.now() - (DUREE_ACCES_SECONDES + 5) * 1000);
    expect(await jetons.verifier(await jetons.signer(utilisateur, ancien))).toBeNull();
  });

  it('refuse un jeton signé avec un autre secret', async () => {
    const autre = new JetonsAcces({ JWT_SECRET: 'un-autre-secret-tout-aussi-long-que-lui' });
    expect(await jetons.verifier(await autre.signer(utilisateur))).toBeNull();
  });

  it('refuse un jeton modifié', async () => {
    const jeton = await jetons.signer(utilisateur);
    const [entete, , signature] = jeton.split('.');
    const faux = Buffer.from(JSON.stringify({ sub: utilisateur.id, role: 'ADMINISTRATEUR' }));
    expect(
      await jetons.verifier(`${entete}.${faux.toString('base64url')}.${signature}`),
    ).toBeNull();
  });

  it('refuse un jeton sans signature (alg none) ou avec un rôle inconnu', async () => {
    const [, corps] = (await jetons.signer(utilisateur)).split('.');
    const none = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url');
    expect(await jetons.verifier(`${none}.${corps}.`)).toBeNull();

    const roleInconnu = await new SignJWT({ role: 'SUPER_ADMIN' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(utilisateur.id)
      .setIssuer('campusinfo-api')
      .setAudience('campusinfo')
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode('secret-de-test-assez-long-pour-hs256!!'));
    expect(await jetons.verifier(roleInconnu)).toBeNull();
  });

  it('refuse un texte quelconque', async () => {
    expect(await jetons.verifier('pas-un-jwt')).toBeNull();
  });
});
