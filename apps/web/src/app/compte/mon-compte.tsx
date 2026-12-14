'use client';

import type { Role, StatutDossier } from '@campusinfo/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Message } from '@/components/formulaire';
import { appelerApi, messageErreur } from '@/lib/api';
import { ACCUEIL } from '@/lib/session';

interface Moi {
  prenom: string;
  nom: string;
  email: string;
  role: Role;
  dossierActif: { reference: string; statut: StatutDossier } | null;
}

const ROLES: Record<Role, string> = {
  ETUDIANT: 'Étudiant',
  CONSEILLER: 'Conseiller',
  ADMINISTRATEUR: 'Administrateur',
};

export function MonCompte() {
  const router = useRouter();
  const [moi, setMoi] = useState<Moi | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    appelerApi<Moi>('/auth/moi').then((resultat) => {
      if (!actif) return;
      if (resultat.ok) setMoi(resultat.donnees);
      else if (resultat.statut === 401) router.replace('/connexion');
      else setErreur(messageErreur(resultat));
    });
    return () => {
      actif = false;
    };
  }, [router]);

  const deconnecter = async () => {
    await appelerApi('/auth/deconnexion', { methode: 'POST' });
    router.push('/connexion');
  };

  if (erreur) return <Message type="erreur">{erreur}</Message>;
  if (!moi) return <p aria-busy="true">Chargement…</p>;

  return (
    <>
      <h1>Bonjour {moi.prenom}</h1>
      <section className="carte" aria-labelledby="titre-compte">
        <h2 id="titre-compte">Mon compte</h2>
        <dl>
          <dt>Nom</dt>
          <dd>
            {moi.prenom} {moi.nom}
          </dd>
          <dt>Email</dt>
          <dd>{moi.email}</dd>
          <dt>Rôle</dt>
          <dd>{ROLES[moi.role]}</dd>
          {moi.dossierActif && (
            <>
              <dt>Dossier</dt>
              <dd>
                {moi.dossierActif.reference} — {moi.dossierActif.statut}
              </dd>
            </>
          )}
        </dl>
        <p>
          <Link href={ACCUEIL[moi.role]}>Retour à mon espace</Link>
        </p>
        <button type="button" onClick={deconnecter}>
          Se déconnecter
        </button>
      </section>
    </>
  );
}
