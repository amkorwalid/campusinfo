'use client';

import { type ReactNode, useState } from 'react';
import { agir, type Issue } from '@/lib/utiliser-api';
import { Alerte, Bouton } from './ui';

/** Bouton qui appelle l'API : désactivé pendant l'appel, erreur annoncée, `apres` rafraîchit l'écran. */
export function BoutonAction({
  chemin,
  methode = 'POST',
  corps,
  apres,
  children,
  variante = 'principal',
  confirmation,
}: {
  chemin: string;
  methode?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  corps?: unknown;
  apres?: (issue: Extract<Issue, { ok: true }>) => void;
  children: ReactNode;
  variante?: 'principal' | 'secondaire' | 'danger' | 'lien';
  /** Question posée avant l'action (actions difficiles à défaire). */
  confirmation?: string;
}) {
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const lancer = async () => {
    if (confirmation && !window.confirm(confirmation)) return;
    setOccupe(true);
    setErreur(null);
    const issue = await agir(chemin, methode, corps);
    setOccupe(false);
    if (issue.ok) apres?.(issue);
    else setErreur(issue.message);
  };

  return (
    <>
      <Bouton variante={variante} disabled={occupe} onClick={lancer}>
        {children}
      </Bouton>
      {erreur && <Alerte>{erreur}</Alerte>}
    </>
  );
}

/**
 * Formulaire qui appelle l'API : `construire` lit les champs ; `libelles` nomme les champs refusés.
 * Réinitialise le formulaire en cas de succès (sauf `garder`).
 */
export function FormulaireAction({
  chemin,
  methode = 'POST',
  construire,
  apres,
  libelles,
  children,
  envoi = 'Enregistrer',
  garder = false,
  succes,
}: {
  chemin: string;
  methode?: 'POST' | 'PUT' | 'PATCH';
  construire: (donnees: FormData) => unknown;
  apres?: (issue: Extract<Issue, { ok: true }>) => void;
  libelles?: Record<string, string>;
  children: ReactNode;
  envoi?: string;
  garder?: boolean;
  succes?: string;
}) {
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  return (
    <form
      className="formulaire"
      onSubmit={async (e) => {
        e.preventDefault();
        const formulaire = e.currentTarget;
        setOccupe(true);
        setErreur(null);
        setOk(false);
        const issue = await agir(chemin, methode, construire(new FormData(formulaire)), libelles);
        setOccupe(false);
        if (issue.ok) {
          if (!garder) formulaire.reset();
          setOk(true);
          apres?.(issue);
        } else setErreur(issue.message);
      }}
    >
      {children}
      <div>
        <Bouton type="submit" disabled={occupe}>
          {envoi}
        </Bouton>
      </div>
      {erreur && <Alerte>{erreur}</Alerte>}
      {ok && succes && <Alerte ton="succes">{succes}</Alerte>}
    </form>
  );
}
