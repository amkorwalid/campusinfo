import type { CookieOptions, Response } from 'express';
import { DUREE_ACCES_SECONDES } from './jeton-acces.ts';

// Les jetons ne sont jamais lisibles par le JavaScript du navigateur : cookies httpOnly.
// SameSite=Strict : web et API sont sur le même site, aucun envoi depuis un autre site (CSRF).
export const COOKIE_ACCES = 'ci_acces';
export const COOKIE_RAFRAICHISSEMENT = 'ci_rafraichissement';

// Le jeton de rafraîchissement ne part que vers /api/auth (rafraîchir, déconnexion).
const CHEMIN_ACCES = '/api';
const CHEMIN_RAFRAICHISSEMENT = '/api/auth';

export interface JetonsSession {
  jetonAcces: string;
  jetonRafraichissement: string;
  expirationRafraichissement: Date;
}

const options = (securise: boolean, path: string): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: securise,
  path,
});

export const poserCookiesSession = (
  reponse: Response,
  session: JetonsSession,
  securise: boolean,
): void => {
  reponse.cookie(COOKIE_ACCES, session.jetonAcces, {
    ...options(securise, CHEMIN_ACCES),
    maxAge: DUREE_ACCES_SECONDES * 1000,
  });
  reponse.cookie(COOKIE_RAFRAICHISSEMENT, session.jetonRafraichissement, {
    ...options(securise, CHEMIN_RAFRAICHISSEMENT),
    expires: session.expirationRafraichissement,
  });
};

export const effacerCookiesSession = (reponse: Response, securise: boolean): void => {
  reponse.clearCookie(COOKIE_ACCES, options(securise, CHEMIN_ACCES));
  reponse.clearCookie(COOKIE_RAFRAICHISSEMENT, options(securise, CHEMIN_RAFRAICHISSEMENT));
};
