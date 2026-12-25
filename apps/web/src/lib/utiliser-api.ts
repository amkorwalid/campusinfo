'use client';

import { useCallback, useEffect, useState } from 'react';
import { appelerApi, messageErreur, type ResultatApi } from './api';

export interface EtatApi<T> {
  donnees: T | null;
  erreur: string | null;
  chargement: boolean;
  /** 404 : la ressource n'existe pas (ex. pas encore de bilan). */
  introuvable: boolean;
  recharger: () => void;
}

/** Charge une ressource de l'API au montage ; `chemin` null = ne rien charger (attente d'un identifiant). */
export function useApi<T>(chemin: string | null): EtatApi<T> {
  const [etat, setEtat] = useState<Omit<EtatApi<T>, 'recharger'>>({
    donnees: null,
    erreur: null,
    chargement: chemin !== null,
    introuvable: false,
  });
  const [version, setVersion] = useState(0);
  const recharger = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (chemin === null) return;
    let actif = true;
    appelerApi<T>(chemin).then((resultat) => {
      if (!actif) return;
      if (resultat.ok) {
        setEtat({ donnees: resultat.donnees, erreur: null, chargement: false, introuvable: false });
      } else {
        setEtat({
          donnees: null,
          erreur: resultat.statut === 404 ? null : messageErreur(resultat),
          chargement: false,
          introuvable: resultat.statut === 404,
        });
      }
    });
    return () => {
      actif = false;
    };
  }, [chemin, version]);

  return { ...etat, recharger };
}

/** Résultat d'une action (bouton) : message d'erreur à afficher, ou succès. */
export type Issue = { ok: true; donnees: unknown } | { ok: false; message: string };

export const agir = async (
  chemin: string,
  methode: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  corps?: unknown,
  libelles?: Record<string, string>,
): Promise<Issue> => {
  const r: ResultatApi<unknown> = await appelerApi(chemin, { methode, corps });
  return r.ok
    ? { ok: true, donnees: r.donnees }
    : { ok: false, message: messageErreur(r, libelles) };
};
