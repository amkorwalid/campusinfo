'use client';

import { CoordonneesBancaires, DetailFacture, type Rib } from '@/components/factures';
import { Alerte, Carte, Chargement, EnTete, Vide } from '@/components/ui';
import type { Facture } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

export default function PageFactures() {
  const factures = useApi<Facture[]>('/moi/factures');
  const dossierId = factures.donnees?.[0]?.dossierId ?? null;
  const rib = useApi<Rib>(dossierId ? `/dossiers/${dossierId}/rib` : null);

  return (
    <>
      <EnTete
        titre="Mes factures"
        sousTitre="Le paiement se fait à l’agence (espèces) ou par virement. Il n’y a pas de paiement en ligne."
      />
      {factures.chargement && <Chargement />}
      {factures.erreur && <Alerte>{factures.erreur}</Alerte>}
      <div className="pile">
        {factures.donnees?.length === 0 && (
          <Carte>
            <Vide>Aucune facture pour le moment.</Vide>
          </Carte>
        )}
        {factures.donnees?.map((f) => (
          <Carte key={f.id} titre={`Facture ${f.numero}`} id={`facture-${f.id}`}>
            <DetailFacture facture={f} />
          </Carte>
        ))}
        {rib.donnees && (
          <Carte titre="Payer par virement" id="rib">
            <CoordonneesBancaires rib={rib.donnees} />
          </Carte>
        )}
      </div>
    </>
  );
}
