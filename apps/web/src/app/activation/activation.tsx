'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Message } from '@/components/formulaire';
import { RenvoyerActivation } from '@/components/renvoyer-activation';
import { appelerApi, messageErreur } from '@/lib/api';
import { lireFragment, useFragment } from '@/lib/fragment';

/**
 * Activation sur clic, en POST : les antivirus de messagerie ouvrent les liens (GET), et certains
 * exécutent même la page ; un clic de l'étudiant est la seule preuve qu'il l'a ouverte lui-même.
 */
export function Activation() {
  const router = useRouter();
  const { jeton } = lireFragment(useFragment());
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [lienInvalide, setLienInvalide] = useState(false);

  const activer = async () => {
    setEnvoi(true);
    const resultat = await appelerApi('/auth/activation', { methode: 'POST', corps: { jeton } });
    if (resultat.ok) {
      router.push('/compte');
      return;
    }
    setLienInvalide(resultat.statut === 410);
    setErreur(messageErreur(resultat));
    setEnvoi(false);
  };

  if (!jeton || lienInvalide) {
    return (
      <>
        <Message type="erreur">
          {erreur ?? 'Ce lien est incomplet.'} Indiquez votre email pour recevoir un nouveau lien.
        </Message>
        <RenvoyerActivation />
      </>
    );
  }

  return (
    <div className="carte">
      <p>Cliquez pour activer votre compte et accéder à votre espace.</p>
      <button type="button" onClick={activer} disabled={envoi}>
        Activer mon compte
      </button>
      {erreur && <Message type="erreur">{erreur}</Message>}
    </div>
  );
}
