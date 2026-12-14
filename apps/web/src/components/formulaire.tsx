// Éléments de formulaire provisoires (phase 1) : accessibles, sans système de design (phase 7).
import type { InputHTMLAttributes, ReactNode } from 'react';

/** `prefixe` : à donner quand deux formulaires de la page ont un champ du même nom (ids uniques). */
export function Champ({
  libelle,
  aide,
  prefixe = 'champ',
  ...input
}: {
  libelle: string;
  aide?: string;
  name: string;
  prefixe?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = `${prefixe}-${input.name}`;
  return (
    <div className="champ">
      <label htmlFor={id}>{libelle}</label>
      <input id={id} aria-describedby={aide ? `${id}-aide` : undefined} {...input} />
      {aide && (
        <small id={`${id}-aide`} className="aide">
          {aide}
        </small>
      )}
    </div>
  );
}

/** Message annoncé par les lecteurs d'écran : alerte pour une erreur, statut pour un succès. */
export function Message({ type, children }: { type: 'erreur' | 'succes'; children: ReactNode }) {
  return (
    <p role={type === 'erreur' ? 'alert' : 'status'} className={`message message-${type}`}>
      {children}
    </p>
  );
}

/** Lit les champs texte d'un formulaire soumis. */
export const lireFormulaire = (formulaire: HTMLFormElement): Record<string, string> =>
  Object.fromEntries(
    [...new FormData(formulaire).entries()].map(([cle, valeur]) => [cle, String(valeur)]),
  );
