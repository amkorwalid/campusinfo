'use client';

import type { StatutRendezVous } from '@campusinfo/shared';
import { ListeRendezVous } from '@/components/rendez-vous';
import { Alerte, Carte, Chargement, EnTete } from '@/components/ui';
import type { RendezVous } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

const ACTIONS: Partial<Record<StatutRendezVous, [StatutRendezVous, string][]>> = {
  DEMANDE: [
    ['CONFIRME', 'Confirmer'],
    ['ANNULE', 'Refuser'],
  ],
  CONFIRME: [
    ['HONORE', 'Honoré'],
    ['ABSENT', 'Absent'],
    ['ANNULE', 'Annuler'],
  ],
};

export default function RendezVousConseiller() {
  const rdv = useApi<RendezVous[]>('/rendez-vous');
  return (
    <>
      <EnTete titre="Rendez-vous" sousTitre="Demandes des étudiants et des visiteurs du site." />
      <Carte id="liste">
        {rdv.chargement && <Chargement />}
        {rdv.erreur && <Alerte>{rdv.erreur}</Alerte>}
        {rdv.donnees && (
          <ListeRendezVous
            rdv={rdv.donnees}
            recharger={rdv.recharger}
            actions={(r) => ACTIONS[r.statut] ?? []}
          />
        )}
      </Carte>
    </>
  );
}
