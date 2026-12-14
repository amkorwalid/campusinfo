'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Champ, lireFormulaire, Message } from '@/components/formulaire';
import { RenvoyerActivation } from '@/components/renvoyer-activation';
import { appelerApi, messageErreur } from '@/lib/api';

export function FormulaireConnexion() {
  const router = useRouter();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<{ texte: string; inactif: boolean } | null>(null);

  const soumettre = async (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    setEnvoi(true);
    setErreur(null);
    const resultat = await appelerApi('/auth/connexion', {
      methode: 'POST',
      corps: lireFormulaire(evenement.currentTarget),
    });
    if (resultat.ok) {
      router.push('/compte');
      return;
    }
    setErreur({
      texte: messageErreur(resultat, { email: 'Email', motDePasse: 'Mot de passe' }),
      inactif: resultat.erreur?.code === 'COMPTE_INACTIF',
    });
    setEnvoi(false);
  };

  return (
    <>
      <form onSubmit={soumettre} className="formulaire carte">
        <Champ libelle="Email" name="email" type="email" autoComplete="email" required />
        <Champ
          libelle="Mot de passe"
          name="motDePasse"
          type="password"
          autoComplete="current-password"
          required
        />
        <button type="submit" disabled={envoi}>
          Se connecter
        </button>
        {erreur && <Message type="erreur">{erreur.texte}</Message>}
      </form>
      {erreur?.inactif && <RenvoyerActivation />}
    </>
  );
}
