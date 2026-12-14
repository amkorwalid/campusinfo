'use client';

import { CanalRendezVous } from '@campusinfo/shared';
import Link from 'next/link';
import { useState } from 'react';
import { appelerApi } from '@/lib/api';
import type { Dictionnaire } from '@/i18n/dictionnaires';

/** Formulaire de rappel du site : visiteur sans compte, consentement obligatoire (loi 09-08). */
export function FormulaireRappel({ textes }: { textes: Dictionnaire }) {
  const [occupe, setOccupe] = useState(false);
  const [issue, setIssue] = useState<'ok' | 'erreur' | 'creneau' | null>(null);

  return (
    <form
      className="formulaire"
      onSubmit={async (e) => {
        e.preventDefault();
        const formulaire = e.currentTarget;
        const f = new FormData(formulaire);
        setOccupe(true);
        setIssue(null);
        const email = String(f.get('email') ?? '').trim();
        const r = await appelerApi('/rendez-vous/public', {
          methode: 'POST',
          corps: {
            nom: String(f.get('nom') ?? '').trim(),
            telephone: String(f.get('telephone') ?? '').trim(),
            ...(email ? { email } : {}),
            dateHeure: new Date(String(f.get('dateHeure'))).toISOString(),
            canal: f.get('canal'),
            consentement: f.get('consentement') === 'on',
          },
        });
        setOccupe(false);
        if (r.ok) {
          formulaire.reset();
          setIssue('ok');
        } else setIssue(r.statut === 409 ? 'creneau' : 'erreur');
      }}
    >
      <div className="champ">
        <label htmlFor="rappel-nom">{textes['rappel.nom']}</label>
        <input id="rappel-nom" name="nom" required maxLength={150} autoComplete="name" />
      </div>
      <div className="champ">
        <label htmlFor="rappel-telephone">{textes['rappel.telephone']}</label>
        <input
          id="rappel-telephone"
          name="telephone"
          type="tel"
          required
          minLength={6}
          maxLength={30}
          autoComplete="tel"
          inputMode="tel"
          dir="ltr"
        />
      </div>
      <div className="champ">
        <label htmlFor="rappel-email">{textes['rappel.email']}</label>
        <input id="rappel-email" name="email" type="email" autoComplete="email" dir="ltr" />
      </div>
      <div className="champ">
        <label htmlFor="rappel-date">{textes['rappel.date']}</label>
        <input id="rappel-date" name="dateHeure" type="datetime-local" required />
      </div>
      <div className="champ">
        <label htmlFor="rappel-canal">{textes['rappel.canal']}</label>
        <select id="rappel-canal" name="canal" defaultValue="TELEPHONE">
          {Object.values(CanalRendezVous).map((c) => (
            <option key={c} value={c}>
              {textes[`rappel.canal.${c}` as keyof Dictionnaire]}
            </option>
          ))}
        </select>
      </div>
      <label className="case">
        <input type="checkbox" name="consentement" required />
        <span>
          {textes['rappel.consentement']}{' '}
          <Link href="/confidentialite">{textes['rappel.politique']}</Link>
        </span>
      </label>
      <div>
        <button type="submit" disabled={occupe}>
          {textes['rappel.envoyer']}
        </button>
      </div>
      {issue === 'ok' && (
        <p role="status" className="alerte alerte-succes">
          {textes['rappel.merci']}
        </p>
      )}
      {issue === 'erreur' && (
        <p role="alert" className="alerte alerte-erreur">
          {textes['rappel.erreur']}
        </p>
      )}
      {issue === 'creneau' && (
        <p role="alert" className="alerte alerte-erreur">
          {textes['rappel.creneau']}
        </p>
      )}
    </form>
  );
}
