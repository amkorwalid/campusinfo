'use client';

import { type FormEvent, useState } from 'react';
import { appelerApi, messageErreur } from '@/lib/api';
import { Champ, lireFormulaire, Message } from './formulaire';

/** Demande un nouvel email d'activation (lien expiré, ou connexion sur un compte pas activé). */
export function RenvoyerActivation() {
  const [envoi, setEnvoi] = useState(false);
  const [retour, setRetour] = useState<{ type: 'erreur' | 'succes'; texte: string } | null>(null);

  const soumettre = async (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    setEnvoi(true);
    const { email } = lireFormulaire(evenement.currentTarget);
    const resultat = await appelerApi<{ message: string }>('/auth/activation/renvoyer', {
      methode: 'POST',
      corps: { email },
    });
    setRetour(
      resultat.ok
        ? { type: 'succes', texte: resultat.donnees.message }
        : { type: 'erreur', texte: messageErreur(resultat, { email: 'Email' }) },
    );
    setEnvoi(false);
  };

  return (
    <form onSubmit={soumettre} className="formulaire" aria-label="Renvoyer l’email d’activation">
      <Champ
        libelle="Email"
        prefixe="renvoi"
        name="email"
        type="email"
        autoComplete="email"
        required
      />
      <button type="submit" disabled={envoi}>
        Recevoir un nouveau lien
      </button>
      {retour && <Message type={retour.type}>{retour.texte}</Message>}
    </form>
  );
}
