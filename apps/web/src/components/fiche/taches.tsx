'use client';

import { FormulaireAction } from '@/components/action';
import { Champ } from '@/components/formulaire';
import { ListeTaches } from '@/components/taches';
import { Alerte, Carte, Chargement } from '@/components/ui';
import type { Tache } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

export function TachesFiche({ dossierId }: { dossierId: string }) {
  const taches = useApi<Tache[]>(`/dossiers/${dossierId}/taches`);
  return (
    <div className="grille">
      <Carte titre="Tâches du dossier" id="taches">
        {taches.chargement && <Chargement />}
        {taches.erreur && <Alerte>{taches.erreur}</Alerte>}
        {taches.donnees && (
          <ListeTaches taches={taches.donnees} recharger={taches.recharger} avecDossier={false} />
        )}
      </Carte>
      <Carte titre="Nouvelle tâche" id="nouvelle-tache">
        <FormulaireAction
          chemin={`/dossiers/${dossierId}/taches`}
          envoi="Ajouter"
          construire={(f) => ({
            titre: String(f.get('titre') ?? '').trim(),
            echeance: String(f.get('echeance') ?? '') || undefined,
          })}
          libelles={{ titre: 'Titre', echeance: 'Échéance' }}
          apres={taches.recharger}
        >
          <Champ name="titre" libelle="Titre" required maxLength={200} prefixe="tache" />
          <Champ name="echeance" libelle="Échéance (facultatif)" type="date" prefixe="tache" />
        </FormulaireAction>
      </Carte>
    </div>
  );
}
