'use client';

import { AvecDossier } from '@/components/avec-dossier';
import { Alerte, Badge, Carte, Chargement, EnTete, Vide } from '@/components/ui';
import { formaterDate, LIBELLE_STATUT_VISA } from '@/lib/libelles';
import type { Visa } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

function Contenu({ dossierId }: { dossierId: string }) {
  const visas = useApi<Visa[]>(`/dossiers/${dossierId}/visas`);
  if (visas.chargement) return <Chargement />;
  if (visas.erreur) return <Alerte>{visas.erreur}</Alerte>;
  const liste = visas.donnees ?? [];
  if (liste.length === 0)
    return (
      <Carte>
        <Vide>Votre demande de visa sera ouverte après le choix de votre offre.</Vide>
      </Carte>
    );
  return (
    <div className="pile">
      {liste.map((v) => (
        <Carte key={v.id} titre={`Demande de visa — tentative ${v.tentative}`} id={`visa-${v.id}`}>
          <p>
            <Badge
              ton={v.statut === 'ACCORDE' ? 'succes' : v.statut === 'REFUSE' ? 'erreur' : 'info'}
            >
              {LIBELLE_STATUT_VISA[v.statut]}
            </Badge>
            {v.dateDepot && <> · déposé le {formaterDate(v.dateDepot)}</>}
            {v.dateDecision && <> · décision le {formaterDate(v.dateDecision)}</>}
          </p>
          {v.motifRefus && <Alerte>Motif du refus : {v.motifRefus}</Alerte>}
          <h3>Étapes</h3>
          <ul className="liste">
            {v.etapes.map((e) => (
              <li key={e.id}>
                <span aria-hidden="true">{e.faite ? '✅' : '⬜'}</span> {e.libelle}
                <span className="sr-only">{e.faite ? ' (faite)' : ' (à faire)'}</span>
                {e.echeance && (
                  <small className="aide"> · avant le {formaterDate(e.echeance)}</small>
                )}
              </li>
            ))}
          </ul>
        </Carte>
      ))}
    </div>
  );
}

export default function PageVisa() {
  return (
    <>
      <EnTete titre="Mon visa" />
      <AvecDossier>{(d) => <Contenu dossierId={d.id} />}</AvecDossier>
    </>
  );
}
