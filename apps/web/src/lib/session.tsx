'use client';

import type { Role } from '@campusinfo/shared';
import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { appelerApi } from './api';

export interface Moi {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  role: Role;
  dossierActif: { id: string; reference: string; statut: string } | null;
}

const ContexteMoi = createContext<Moi | null>(null);
export const useMoi = (): Moi => {
  const moi = useContext(ContexteMoi);
  if (!moi) throw new Error('useMoi hors de <Session>');
  return moi;
};

/** Page d'accueil de chaque rôle. */
export const ACCUEIL: Record<Role, string> = {
  ETUDIANT: '/etudiant',
  CONSEILLER: '/conseiller',
  ADMINISTRATEUR: '/admin',
};

/**
 * Protège un espace : sans session, retour à la connexion ; avec un autre rôle, vers l'espace de ce rôle.
 * L'API refuse de toute façon (RolesGuard) : ceci ne sert qu'à ne pas montrer une page vide.
 * `acceptes` : rôles admis (l'administrateur voit les écrans du conseiller).
 */
export function Session({ acceptes, children }: { acceptes: Role[]; children: ReactNode }) {
  const router = useRouter();
  const [moi, setMoi] = useState<Moi | null>(null);

  useEffect(() => {
    let actif = true;
    appelerApi<Moi>('/auth/moi').then((r) => {
      if (!actif) return;
      if (!r.ok) {
        if (r.statut === 401) router.replace('/connexion');
        return;
      }
      if (!acceptes.includes(r.donnees.role)) router.replace(ACCUEIL[r.donnees.role]);
      else setMoi(r.donnees);
    });
    return () => {
      actif = false;
    };
  }, [router, acceptes]);

  if (!moi) {
    return (
      <p className="chargement" role="status" aria-busy="true">
        Chargement…
      </p>
    );
  }
  return <ContexteMoi.Provider value={moi}>{children}</ContexteMoi.Provider>;
}
