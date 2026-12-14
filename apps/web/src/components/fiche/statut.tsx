'use client';

import { statutsAvecMotifObligatoire, type StatutDossier } from '@campusinfo/shared';
import { useState } from 'react';
import { FormulaireAction } from '@/components/action';
import { Champ } from '@/components/formulaire';
import { Carte, Selection, Tableau, Vide } from '@/components/ui';
import { Badge } from '@/components/ui';
import { formaterDateHeure, LIBELLE_STATUT_DOSSIER, tonDossier } from '@/lib/libelles';
import type { Dossier, Historique } from '@/lib/types';
import { useMoi } from '@/lib/session';
import { useApi } from '@/lib/utiliser-api';

interface Utilisateur {
  id: string;
  prenom: string;
  nom: string;
}

export function Statut({ dossier, recharger }: { dossier: Dossier; recharger: () => void }) {
  const moi = useMoi();
  const [cible, setCible] = useState('');
  const historique = useApi<Historique[]>(`/dossiers/${dossier.id}/historique`);
  const conseillers = useApi<Utilisateur[]>(
    moi.role === 'ADMINISTRATEUR' ? '/utilisateurs?role=CONSEILLER' : null,
  );
  const motifRequis = statutsAvecMotifObligatoire.includes(cible as StatutDossier);

  return (
    <div className="grille">
      <Carte titre="Changer le statut" id="statut">
        {dossier.transitionsPossibles.length === 0 ? (
          <Vide>Aucun changement de statut possible.</Vide>
        ) : (
          <FormulaireAction
            chemin={`/dossiers/${dossier.id}/statut`}
            envoi="Changer le statut"
            construire={(f) => ({
              statut: f.get('statut'),
              motif: String(f.get('motif') ?? '').trim() || undefined,
            })}
            libelles={{ statut: 'Statut', motif: 'Motif' }}
            apres={() => {
              setCible('');
              recharger();
              historique.recharger();
            }}
          >
            <Selection
              name="statut"
              libelle="Nouveau statut"
              vide="Choisir…"
              required
              value={cible}
              onChange={(e) => setCible(e.target.value)}
              options={dossier.transitionsPossibles.map((s) => ({
                valeur: s,
                libelle: LIBELLE_STATUT_DOSSIER[s],
              }))}
            />
            <Champ
              name="motif"
              libelle={motifRequis ? 'Motif (obligatoire)' : 'Motif (facultatif)'}
              required={motifRequis}
              maxLength={1000}
              prefixe="statut"
            />
          </FormulaireAction>
        )}
      </Carte>

      {moi.role === 'ADMINISTRATEUR' && (
        <Carte titre="Conseiller assigné" id="assignation">
          <p>
            {dossier.conseiller
              ? `${dossier.conseiller.prenom} ${dossier.conseiller.nom}`
              : 'Aucun conseiller assigné.'}
          </p>
          <FormulaireAction
            chemin={`/dossiers/${dossier.id}/conseiller`}
            methode="PUT"
            garder
            envoi="Assigner"
            construire={(f) => ({ conseillerId: f.get('conseillerId') })}
            apres={() => {
              recharger();
              historique.recharger();
            }}
          >
            <Selection
              name="conseillerId"
              libelle="Conseiller"
              vide="Choisir…"
              required
              defaultValue={dossier.conseiller?.id ?? ''}
              options={(conseillers.donnees ?? []).map((c) => ({
                valeur: c.id,
                libelle: `${c.prenom} ${c.nom}`,
              }))}
            />
          </FormulaireAction>
        </Carte>
      )}

      <Carte titre="Historique des statuts" id="historique">
        {historique.donnees && historique.donnees.length > 0 && (
          <Tableau
            legende="Historique des statuts"
            entetes={['Date', 'Changement', 'Auteur', 'Motif']}
          >
            {historique.donnees.map((h) => (
              <tr key={h.id}>
                <td>{formaterDateHeure(h.date)}</td>
                <td>
                  {h.ancien ? `${LIBELLE_STATUT_DOSSIER[h.ancien]} → ` : ''}
                  <Badge ton={tonDossier(h.nouveau)}>{LIBELLE_STATUT_DOSSIER[h.nouveau]}</Badge>
                </td>
                <td>
                  {h.auteur.prenom} {h.auteur.nom}
                </td>
                <td>{h.motif ?? '—'}</td>
              </tr>
            ))}
          </Tableau>
        )}
      </Carte>
    </div>
  );
}
