'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { Champ, lireFormulaire, Message } from '@/components/formulaire';
import { appelerApi, messageErreur } from '@/lib/api';

const LIBELLES = {
  prenom: 'Prénom',
  nom: 'Nom',
  email: 'Email',
  telephone: 'Téléphone',
  motDePasse: 'Mot de passe (12 caractères au moins)',
  consentement: 'Consentement',
};

export function FormulaireInscription() {
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<{ texte: string; compteExistant: boolean } | null>(null);
  const [inscrit, setInscrit] = useState(false);

  const soumettre = async (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    setEnvoi(true);
    setErreur(null);
    const { consentement, telephone, ...champs } = lireFormulaire(evenement.currentTarget);
    const resultat = await appelerApi('/auth/inscription', {
      methode: 'POST',
      corps: { ...champs, telephone: telephone || undefined, consentement: consentement === 'on' },
    });
    if (resultat.ok) setInscrit(true);
    else {
      setErreur({
        texte: messageErreur(resultat, LIBELLES),
        compteExistant: resultat.erreur?.code === 'EMAIL_DEJA_UTILISE',
      });
    }
    setEnvoi(false);
  };

  if (inscrit) {
    return (
      <Message type="succes">
        Compte créé. Vérifiez votre boîte mail : un lien valable 24 heures permet de l’activer.
      </Message>
    );
  }

  return (
    <form onSubmit={soumettre} className="formulaire carte">
      <Champ libelle={LIBELLES.prenom} name="prenom" autoComplete="given-name" required />
      <Champ libelle={LIBELLES.nom} name="nom" autoComplete="family-name" required />
      <Champ libelle={LIBELLES.email} name="email" type="email" autoComplete="email" required />
      <Champ
        libelle={`${LIBELLES.telephone} (facultatif)`}
        name="telephone"
        type="tel"
        autoComplete="tel"
      />
      <Champ
        libelle={LIBELLES.motDePasse}
        name="motDePasse"
        type="password"
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        required
      />
      <div className="case">
        <input id="champ-consentement" name="consentement" type="checkbox" required />
        <label htmlFor="champ-consentement">
          J’accepte que Campus Info traite mes données personnelles pour m’accompagner dans mon
          projet d’études, conformément à la loi 09-08.
        </label>
      </div>
      <button type="submit" disabled={envoi}>
        Créer mon compte
      </button>
      {erreur && (
        <Message type="erreur">
          {erreur.texte}{' '}
          {erreur.compteExistant && (
            <>
              <Link href="/connexion">Se connecter</Link> ·{' '}
              <Link href="/mot-de-passe-oublie">Mot de passe oublié</Link>
            </>
          )}
        </Message>
      )}
    </form>
  );
}
