'use client';

import { CanalRendezVous, type StatutRendezVous } from '@campusinfo/shared';
import { BoutonAction } from '@/components/action';
import { formaterDateHeure, LIBELLE_CANAL, LIBELLE_STATUT_RENDEZ_VOUS } from '@/lib/libelles';
import type { RendezVous } from '@/lib/types';
import { Badge, Tableau, Vide } from './ui';

export const OPTIONS_CANAL = Object.values(CanalRendezVous).map((c) => ({
  valeur: c,
  libelle: LIBELLE_CANAL[c],
}));

const TON: Record<StatutRendezVous, 'info' | 'succes' | 'erreur' | 'neutre' | 'attention'> = {
  DEMANDE: 'attention',
  CONFIRME: 'info',
  HONORE: 'succes',
  ANNULE: 'neutre',
  ABSENT: 'erreur',
};

export function ListeRendezVous({
  rdv,
  actions,
  recharger,
}: {
  rdv: RendezVous[];
  /** Actions possibles selon le statut : [statut cible, libellé]. */
  actions: (r: RendezVous) => [StatutRendezVous, string][];
  recharger: () => void;
}) {
  if (rdv.length === 0) return <Vide>Aucun rendez-vous.</Vide>;
  return (
    <Tableau legende="Rendez-vous" entetes={['Date', 'Avec', 'Canal', 'Statut', 'Actions']}>
      {rdv.map((r) => (
        <tr key={r.id}>
          <td>{formaterDateHeure(r.dateHeure)}</td>
          <td>
            {r.etudiant
              ? `${r.etudiant.utilisateur.prenom} ${r.etudiant.utilisateur.nom}`
              : `${r.nomProspect ?? ''} (visiteur, ${r.telephoneProspect ?? ''})`}
          </td>
          <td>{LIBELLE_CANAL[r.canal]}</td>
          <td>
            <Badge ton={TON[r.statut]}>{LIBELLE_STATUT_RENDEZ_VOUS[r.statut]}</Badge>
          </td>
          <td>
            <div className="ligne">
              {actions(r).map(([statut, libelle]) => (
                <BoutonAction
                  key={statut}
                  chemin={`/rendez-vous/${r.id}`}
                  methode="PATCH"
                  corps={{ statut }}
                  variante={statut === 'ANNULE' || statut === 'ABSENT' ? 'secondaire' : 'principal'}
                  apres={recharger}
                  confirmation={statut === 'ANNULE' ? 'Annuler ce rendez-vous ?' : undefined}
                >
                  {libelle}
                </BoutonAction>
              ))}
            </div>
          </td>
        </tr>
      ))}
    </Tableau>
  );
}
