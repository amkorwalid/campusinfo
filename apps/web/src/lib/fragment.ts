// Les liens des emails portent le jeton dans le fragment (#jeton=…) : le navigateur ne l'envoie
// jamais au serveur web ni dans l'en-tête Referer. Seul le JavaScript de la page le lit.
import { useSyncExternalStore } from 'react';

export const lireFragment = (hash: string): { jeton: string | null; invitation: boolean } => {
  const parametres = new URLSearchParams(hash.replace(/^#/, ''));
  return {
    jeton: parametres.get('jeton') || null,
    invitation: parametres.get('invitation') === '1',
  };
};

const abonner = (rappel: () => void) => {
  window.addEventListener('hashchange', rappel);
  return () => window.removeEventListener('hashchange', rappel);
};

/** Fragment de l'URL courante ; chaîne vide au rendu serveur. */
export const useFragment = (): string =>
  useSyncExternalStore(
    abonner,
    () => window.location.hash,
    () => '',
  );
