'use client';

import type { TypeDocument } from '@campusinfo/shared';
import { useState } from 'react';
import { appelerApi, messageErreur } from '@/lib/api';
import {
  formaterDate,
  LIBELLE_STATUT_DOCUMENT,
  LIBELLE_TYPE_DOCUMENT,
  tonDocument,
} from '@/lib/libelles';
import type { Document } from '@/lib/types';
import { Alerte, Badge, Bouton } from './ui';

/** Ouvre le fichier par une URL signée de 5 min, demandée à la volée (jamais stockée). */
export function BoutonVoir({ dossierId, documentId }: { dossierId: string; documentId: string }) {
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <>
      <Bouton
        variante="secondaire"
        onClick={async () => {
          setErreur(null);
          const r = await appelerApi<{ url: string }>(
            `/dossiers/${dossierId}/documents/${documentId}/lien`,
          );
          if (r.ok) window.open(r.donnees.url, '_blank', 'noopener');
          else setErreur(messageErreur(r));
        }}
      >
        Voir le fichier
      </Bouton>
      {erreur && <Alerte>{erreur}</Alerte>}
    </>
  );
}

/** Choix d'un fichier et envoi (multipart). Le serveur contrôle la taille et le type réel. */
export function EnvoiDocument({
  dossierId,
  type,
  libelleBouton,
  apres,
}: {
  dossierId: string;
  type: TypeDocument;
  libelleBouton: string;
  apres: () => void;
}) {
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const id = `fichier-${type}`;
  return (
    <form
      className="formulaire-ligne"
      onSubmit={async (e) => {
        e.preventDefault();
        const formulaire = e.currentTarget;
        const fichier = new FormData(formulaire).get('fichier');
        if (!(fichier instanceof File) || fichier.size === 0) {
          setErreur('Choisissez un fichier.');
          return;
        }
        setOccupe(true);
        setErreur(null);
        const corps = new FormData();
        corps.set('type', type);
        corps.set('fichier', fichier);
        const r = await appelerApi(`/dossiers/${dossierId}/documents`, { methode: 'POST', corps });
        setOccupe(false);
        if (r.ok) {
          formulaire.reset();
          apres();
        } else if (r.erreur?.code === 'TYPE_FICHIER_INVALIDE')
          setErreur('Format refusé : envoyez un PDF, un JPEG ou un PNG.');
        else setErreur(messageErreur(r));
      }}
    >
      <div className="champ">
        <label htmlFor={id}>{libelleBouton}</label>
        <input
          id={id}
          name="fichier"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        />
      </div>
      <Bouton type="submit" disabled={occupe}>
        Envoyer
      </Bouton>
      {erreur && <Alerte>{erreur}</Alerte>}
    </form>
  );
}

export function EtatDocument({ d }: { d: Document }) {
  return (
    <>
      <Badge ton={tonDocument(d.statut)}>{LIBELLE_STATUT_DOCUMENT[d.statut]}</Badge>
      {d.statut === 'REJETE' && d.motifRejet && (
        <p className="message-erreur message">Motif : {d.motifRejet}</p>
      )}
      {d.dateExpiration && (
        <small className="aide"> · valable jusqu’au {formaterDate(d.dateExpiration)}</small>
      )}
    </>
  );
}

export const nomDocument = (d: Document) => LIBELLE_TYPE_DOCUMENT[d.type];
