'use client';

import { useState } from 'react';
import { ListeTaches } from '@/components/taches';
import { Alerte, Carte, Chargement, EnTete } from '@/components/ui';
import type { Tache } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

export default function PageTaches() {
  const [terminees, setTerminees] = useState(false);
  const taches = useApi<Tache[]>(`/taches${terminees ? '?terminees=true' : ''}`);
  return (
    <>
      <EnTete
        titre="Mes tâches"
        sousTitre="Créez une tâche depuis la fiche d’un dossier. Un rappel vous est envoyé chaque matin."
      />
      <Carte id="liste">
        <label className="case">
          <input
            type="checkbox"
            checked={terminees}
            onChange={(e) => setTerminees(e.target.checked)}
          />
          Afficher aussi les tâches terminées
        </label>
        {taches.chargement && <Chargement />}
        {taches.erreur && <Alerte>{taches.erreur}</Alerte>}
        {taches.donnees && <ListeTaches taches={taches.donnees} recharger={taches.recharger} />}
      </Carte>
    </>
  );
}
