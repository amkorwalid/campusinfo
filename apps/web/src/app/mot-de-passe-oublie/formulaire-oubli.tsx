'use client';

import { type FormEvent, useState } from 'react';
import { Champ, lireFormulaire, Message } from '@/components/formulaire';
import { appelerApi, messageErreur } from '@/lib/api';

export function FormulaireOubli() {
  const [envoi, setEnvoi] = useState(false);
  const [retour, setRetour] = useState<{ type: 'erreur' | 'succes'; texte: string } | null>(null);

  const soumettre = async (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    setEnvoi(true);
    const resultat = await appelerApi<{ message: string }>('/auth/mot-de-passe/oubli', {
      methode: 'POST',
      corps: lireFormulaire(evenement.currentTarget),
    });
    setRetour(
      resultat.ok
        ? { type: 'succes', texte: resultat.donnees.message }
        : { type: 'erreur', texte: messageErreur(resultat, { email: 'Email' }) },
    );
    setEnvoi(false);
  };

  return (
    <form onSubmit={soumettre} className="formulaire carte">
      <Champ libelle="Email" name="email" type="email" autoComplete="email" required />
      <button type="submit" disabled={envoi}>
        Recevoir un lien
      </button>
      {retour && <Message type={retour.type}>{retour.texte}</Message>}
    </form>
  );
}
