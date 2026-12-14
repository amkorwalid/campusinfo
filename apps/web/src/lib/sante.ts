export type EtatService = 'ok' | 'erreur';

export type EtatApi =
  | { statut: 'ok' | 'degrade'; services: Record<'postgres' | 'redis' | 'stockage', EtatService> }
  | { statut: 'injoignable' };

/** Interroge GET /api/sante. Ne lève jamais : une API arrêtée donne « injoignable ». */
export const lireSante = async (
  apiUrl: string | undefined,
  f: typeof fetch = fetch,
): Promise<EtatApi> => {
  if (!apiUrl) return { statut: 'injoignable' };
  try {
    // 503 est une réponse attendue quand une dépendance est arrêtée : le corps reste lisible.
    const reponse = await f(`${apiUrl}/sante`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3_000),
    });
    if (reponse.status !== 200 && reponse.status !== 503) return { statut: 'injoignable' };
    return (await reponse.json()) as EtatApi;
  } catch {
    return { statut: 'injoignable' };
  }
};
