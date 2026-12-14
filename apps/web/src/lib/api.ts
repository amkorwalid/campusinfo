// Appels du navigateur vers l'API. Les jetons de session sont dans des cookies httpOnly posés par l'API :
// le JavaScript ne les voit jamais, il demande seulement au navigateur de les envoyer (credentials).
import type { CodeErreur, ErreurApi } from '@campusinfo/shared';

export type ResultatApi<T> =
  | { ok: true; statut: number; donnees: T }
  /** statut 0 : API injoignable ; erreur null : réponse sans corps exploitable. */
  | { ok: false; statut: number; erreur: ErreurApi | null };

export interface OptionsAppel {
  methode?: 'GET' | 'POST';
  corps?: unknown;
}

/**
 * Crée la fonction d'appel. Sur un 401 « session expirée », elle demande une seule fois un nouveau
 * jeton d'accès (POST /auth/rafraichir) puis rejoue la requête. Les rafraîchissements simultanés
 * sont regroupés : l'API tourne le jeton à chaque usage et traiterait un second envoi comme un rejeu.
 */
export const creerClientApi = (baseUrl: string | undefined, f: typeof fetch = fetch) => {
  let rafraichissement: Promise<boolean> | null = null;

  const rafraichir = (): Promise<boolean> => {
    rafraichissement ??= f(`${baseUrl}/auth/rafraichir`, { method: 'POST', credentials: 'include' })
      .then(
        (reponse) => reponse.ok,
        () => false,
      )
      .finally(() => {
        rafraichissement = null;
      });
    return rafraichissement;
  };

  const envoyer = (chemin: string, { methode = 'GET', corps }: OptionsAppel) =>
    f(`${baseUrl}${chemin}`, {
      method: methode,
      credentials: 'include',
      cache: 'no-store',
      headers: corps === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });

  return async <T>(chemin: string, options: OptionsAppel = {}): Promise<ResultatApi<T>> => {
    if (!baseUrl) return { ok: false, statut: 0, erreur: null };
    try {
      let reponse = await envoyer(chemin, options);
      if (reponse.status === 401 && chemin !== '/auth/rafraichir') {
        const erreur = (await lireJson(reponse.clone())) as ErreurApi | null;
        if (erreur?.code === 'NON_AUTHENTIFIE' && (await rafraichir())) {
          reponse = await envoyer(chemin, options);
        }
      }
      const json = await lireJson(reponse);
      return reponse.ok
        ? { ok: true, statut: reponse.status, donnees: json as T }
        : { ok: false, statut: reponse.status, erreur: json as ErreurApi | null };
    } catch {
      return { ok: false, statut: 0, erreur: null };
    }
  };
};

const lireJson = async (reponse: Response): Promise<unknown> => {
  const texte = await reponse.text();
  try {
    return texte ? JSON.parse(texte) : null;
  } catch {
    return null;
  }
};

export const appelerApi = creerClientApi(process.env.NEXT_PUBLIC_API_URL);

const MESSAGES: Partial<Record<CodeErreur, string>> = {
  EMAIL_DEJA_UTILISE:
    'Un compte existe déjà avec cet email. Connectez-vous, ou utilisez « mot de passe oublié ».',
  JETON_INVALIDE: 'Ce lien a expiré ou a déjà été utilisé.',
  IDENTIFIANTS_INVALIDES: 'Email ou mot de passe incorrect.',
  COMPTE_INACTIF:
    'Votre compte n’est pas encore activé : ouvrez le lien reçu par email, ou demandez-en un nouveau.',
  COMPTE_DESACTIVE: 'Ce compte est désactivé. Contactez l’agence.',
  NON_AUTHENTIFIE: 'Votre session a expiré. Reconnectez-vous.',
  ACCES_REFUSE: 'Vous n’avez pas accès à cette page.',
};

/** Message à afficher pour un appel échoué. `libelles` : noms lisibles des champs du formulaire. */
export const messageErreur = (
  resultat: Extract<ResultatApi<unknown>, { ok: false }>,
  libelles: Record<string, string> = {},
): string => {
  const { erreur, statut } = resultat;
  if (statut === 0) return 'Service indisponible. Réessayez dans un instant.';
  if (erreur?.code === 'TROP_DE_TENTATIVES') {
    const minutes = Math.ceil((erreur.reessayerDansSecondes ?? 60) / 60);
    return `Trop de tentatives. Réessayez dans ${minutes} minute${minutes > 1 ? 's' : ''}.`;
  }
  if (erreur?.code === 'DONNEES_INVALIDES' && erreur.champs?.length) {
    return `Vérifiez : ${erreur.champs.map((c) => libelles[c] ?? c).join(', ')}.`;
  }
  return (erreur && MESSAGES[erreur.code]) ?? 'Une erreur est survenue. Réessayez.';
};
