'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Champ, lireFormulaire, Message } from '@/components/formulaire';
import { appelerApi, messageErreur } from '@/lib/api';
import { lireFragment, useFragment } from '@/lib/fragment';

export function FormulaireReinitialisation() {
  const router = useRouter();
  const { jeton, invitation } = lireFragment(useFragment());
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const soumettre = async (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const { motDePasse, confirmation } = lireFormulaire(evenement.currentTarget);
    if (motDePasse !== confirmation) {
      setErreur('Les deux mots de passe ne sont pas identiques.');
      return;
    }
    setEnvoi(true);
    setErreur(null);
    const resultat = await appelerApi('/auth/mot-de-passe/reinitialiser', {
      methode: 'POST',
      corps: { jeton, motDePasse },
    });
    if (resultat.ok) {
      router.push('/compte');
      return;
    }
    setErreur(
      messageErreur(resultat, { motDePasse: 'Mot de passe (12 caractères au moins)' }) +
        (resultat.statut === 410 ? ' Demandez un nouveau lien.' : ''),
    );
    setEnvoi(false);
  };

  return (
    <>
      <h1>{invitation ? 'Bienvenue dans l’équipe' : 'Choisir un nouveau mot de passe'}</h1>
      {!jeton ? (
        <Message type="erreur">
          Ce lien est incomplet. <Link href="/mot-de-passe-oublie">Demander un nouveau lien</Link>
        </Message>
      ) : (
        <form onSubmit={soumettre} className="formulaire carte">
          <Champ
            libelle="Nouveau mot de passe"
            aide="12 caractères au moins."
            name="motDePasse"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
          <Champ
            libelle="Confirmer le mot de passe"
            name="confirmation"
            type="password"
            autoComplete="new-password"
            required
          />
          <button type="submit" disabled={envoi}>
            {invitation ? 'Activer mon compte' : 'Enregistrer'}
          </button>
          {erreur && <Message type="erreur">{erreur}</Message>}
        </form>
      )}
    </>
  );
}
