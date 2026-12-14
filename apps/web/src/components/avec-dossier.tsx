'use client';

import type { ReactNode } from 'react';
import type { DossierEtudiant } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';
import { Alerte, Chargement } from './ui';

/** Charge le dossier de l'étudiant connecté (jamais d'identifiant dans l'URL) puis rend l'écran. */
export function AvecDossier({
  children,
}: {
  children: (dossier: DossierEtudiant, recharger: () => void) => ReactNode;
}) {
  const etat = useApi<DossierEtudiant>('/moi/dossier');
  if (etat.chargement) return <Chargement />;
  if (etat.erreur) return <Alerte>{etat.erreur}</Alerte>;
  if (!etat.donnees)
    return <Alerte>Aucun dossier n’est ouvert pour votre compte. Contactez l’agence.</Alerte>;
  return <>{children(etat.donnees, etat.recharger)}</>;
}
