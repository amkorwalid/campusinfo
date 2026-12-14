'use client';

import { useState } from 'react';
import { appelerApi, messageErreur } from '@/lib/api';
import {
  formaterDate,
  formaterMontant,
  LIBELLE_MODE_PAIEMENT,
  LIBELLE_STATUT_FACTURE,
  LIBELLE_TYPE_FACTURE,
  tonFacture,
} from '@/lib/libelles';
import type { Facture } from '@/lib/types';
import { Alerte, Badge, Bouton, Tableau } from './ui';

export interface Rib {
  configure: boolean;
  titulaire: string | null;
  banque: string | null;
  rib: string | null;
  iban: string | null;
  bic: string | null;
  referenceVirement: string;
}

/** Coordonnées bancaires pour un virement : l'étudiant indique la référence du dossier. */
export function CoordonneesBancaires({ rib }: { rib: Rib }) {
  if (!rib.configure)
    return (
      <p className="aide">
        Les coordonnées bancaires ne sont pas encore renseignées : demandez-les à l’agence.
      </p>
    );
  return (
    <dl>
      {rib.titulaire && (
        <>
          <dt>Titulaire</dt>
          <dd>{rib.titulaire}</dd>
        </>
      )}
      {rib.banque && (
        <>
          <dt>Banque</dt>
          <dd>{rib.banque}</dd>
        </>
      )}
      {rib.rib && (
        <>
          <dt>RIB</dt>
          <dd>{rib.rib}</dd>
        </>
      )}
      {rib.iban && (
        <>
          <dt>IBAN</dt>
          <dd>{rib.iban}</dd>
        </>
      )}
      {rib.bic && (
        <>
          <dt>BIC</dt>
          <dd>{rib.bic}</dd>
        </>
      )}
      <dt>Référence à indiquer</dt>
      <dd>{rib.referenceVirement}</dd>
    </dl>
  );
}

/** Reçu d'un paiement : URL signée de 5 min demandée au clic. */
export function BoutonRecu({
  dossierId,
  facture,
  paiementId,
}: {
  dossierId: string;
  facture: string;
  paiementId: string;
}) {
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <>
      <Bouton
        variante="lien"
        onClick={async () => {
          setErreur(null);
          const r = await appelerApi<{ url: string }>(
            `/dossiers/${dossierId}/factures/${facture}/paiements/${paiementId}/recu`,
          );
          if (r.ok) window.open(r.donnees.url, '_blank', 'noopener');
          else
            setErreur(r.statut === 404 ? 'Le reçu est en cours de préparation.' : messageErreur(r));
        }}
      >
        Reçu
      </Bouton>
      {erreur && <Alerte ton="info">{erreur}</Alerte>}
    </>
  );
}

export function DetailFacture({
  facture,
  actions,
}: {
  facture: Facture;
  actions?: React.ReactNode;
}) {
  return (
    <>
      <p className="ligne">
        <Badge ton={tonFacture(facture.statut)}>{LIBELLE_STATUT_FACTURE[facture.statut]}</Badge>
        <span>{LIBELLE_TYPE_FACTURE[facture.type]}</span>
        <span>émise le {formaterDate(facture.dateEmission)}</span>
      </p>
      <Tableau
        legende={`Lignes de la facture ${facture.numero}`}
        entetes={['Prestation', 'Quantité', 'Prix unitaire']}
      >
        {facture.lignes.map((l) => (
          <tr key={l.id}>
            <td>{l.prestation.libelle}</td>
            <td>{l.quantite}</td>
            <td className="num">{formaterMontant(l.prixUnitaire, facture.devise)}</td>
          </tr>
        ))}
      </Tableau>
      <p>
        Total : <strong>{formaterMontant(facture.montantTotal, facture.devise)}</strong> · Payé :{' '}
        {formaterMontant(facture.totalPaye, facture.devise)} · Reste dû :{' '}
        <strong>{formaterMontant(facture.resteDu, facture.devise)}</strong>
      </p>
      {facture.paiements.length > 0 && (
        <>
          <h3>Paiements reçus</h3>
          <ul className="liste">
            {facture.paiements.map((p) => (
              <li key={p.id} className="ligne-espacee">
                <span>
                  {formaterMontant(p.montant, facture.devise)} — {LIBELLE_MODE_PAIEMENT[p.mode]}
                  {p.referenceVirement ? ` (${p.referenceVirement})` : ''} le{' '}
                  {formaterDate(p.dateReception)}
                </span>
                {p.recuDisponible ? (
                  <BoutonRecu
                    dossierId={facture.dossierId}
                    facture={facture.id}
                    paiementId={p.id}
                  />
                ) : (
                  <small className="aide">Reçu en préparation</small>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {actions}
    </>
  );
}
