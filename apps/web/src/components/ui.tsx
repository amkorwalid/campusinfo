// Composants du système de design Campus Info : sobres, accessibles, sans dépendance.
import Link from 'next/link';
import type {
  ButtonHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import type { Ton } from '@/lib/libelles';

export function Badge({ ton = 'neutre', children }: { ton?: Ton; children: ReactNode }) {
  return <span className={`badge badge-${ton}`}>{children}</span>;
}

export function Carte({
  titre,
  actions,
  children,
  id,
}: {
  titre?: string;
  actions?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  const idTitre = id ? `${id}-titre` : undefined;
  return (
    <section className="carte" aria-labelledby={idTitre} id={id}>
      {(titre || actions) && (
        <header className="carte-entete">
          {titre && <h2 id={idTitre}>{titre}</h2>}
          {actions && <div className="carte-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function EnTete({
  titre,
  sousTitre,
  actions,
}: {
  titre: string;
  sousTitre?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="page-entete">
      <div>
        <h1>{titre}</h1>
        {sousTitre && <p className="intro">{sousTitre}</p>}
      </div>
      {actions && <div className="carte-actions">{actions}</div>}
    </div>
  );
}

type PropsBouton = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: 'principal' | 'secondaire' | 'danger' | 'lien';
};

export function Bouton({
  variante = 'principal',
  className = '',
  type = 'button',
  ...reste
}: PropsBouton) {
  return <button type={type} className={`bouton bouton-${variante} ${className}`} {...reste} />;
}

export function LienBouton({
  href,
  variante = 'principal',
  children,
}: {
  href: string;
  variante?: 'principal' | 'secondaire';
  children: ReactNode;
}) {
  return (
    <Link href={href} className={`bouton bouton-${variante}`}>
      {children}
    </Link>
  );
}

function Etiquette({
  id,
  libelle,
  aide,
  children,
}: {
  id: string;
  libelle: string;
  aide?: string;
  children: ReactNode;
}) {
  return (
    <div className="champ">
      <label htmlFor={id}>{libelle}</label>
      {children}
      {aide && (
        <small id={`${id}-aide`} className="aide">
          {aide}
        </small>
      )}
    </div>
  );
}

export function Selection({
  libelle,
  aide,
  options,
  vide,
  ...reste
}: {
  libelle: string;
  aide?: string;
  name: string;
  options: { valeur: string; libelle: string }[];
  /** Libellé de l'option vide (choix facultatif ou à faire). */
  vide?: string;
} & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = `selection-${reste.name}`;
  return (
    <Etiquette id={id} libelle={libelle} aide={aide}>
      <select id={id} aria-describedby={aide ? `${id}-aide` : undefined} {...reste}>
        {vide !== undefined && <option value="">{vide}</option>}
        {options.map((o) => (
          <option key={o.valeur} value={o.valeur}>
            {o.libelle}
          </option>
        ))}
      </select>
    </Etiquette>
  );
}

export function ZoneTexte({
  libelle,
  aide,
  ...reste
}: { libelle: string; aide?: string; name: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = `zone-${reste.name}`;
  return (
    <Etiquette id={id} libelle={libelle} aide={aide}>
      <textarea id={id} rows={4} aria-describedby={aide ? `${id}-aide` : undefined} {...reste} />
    </Etiquette>
  );
}

export function Chargement({ texte = 'Chargement…' }: { texte?: string }) {
  return (
    <p className="chargement" role="status" aria-busy="true">
      {texte}
    </p>
  );
}

export function Vide({ children }: { children: ReactNode }) {
  return <p className="vide">{children}</p>;
}

export function Alerte({
  ton = 'erreur',
  children,
}: {
  ton?: 'erreur' | 'succes' | 'info';
  children: ReactNode;
}) {
  return (
    <p role={ton === 'erreur' ? 'alert' : 'status'} className={`alerte alerte-${ton}`}>
      {children}
    </p>
  );
}

/** Tableau accessible : défile horizontalement sur téléphone, sans casser la mise en page. */
export function Tableau({
  legende,
  entetes,
  children,
}: {
  legende: string;
  entetes: string[];
  children: ReactNode;
}) {
  return (
    <div className="tableau-defilant" tabIndex={0} role="region" aria-label={legende}>
      <table>
        <caption className="sr-only">{legende}</caption>
        <thead>
          <tr>
            {entetes.map((e) => (
              <th key={e} scope="col">
                {e}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Ressource chargée : gère chargement, erreur ; sinon rend les données. */
export function Etat<T>({
  etat,
  children,
}: {
  etat: { donnees: T | null; erreur: string | null; chargement: boolean };
  children: (donnees: T) => ReactNode;
}) {
  if (etat.chargement) return <Chargement />;
  if (etat.erreur) return <Alerte>{etat.erreur}</Alerte>;
  if (etat.donnees === null) return null;
  return <>{children(etat.donnees)}</>;
}
