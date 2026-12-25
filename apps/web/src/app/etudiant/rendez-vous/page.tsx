'use client';

import { FormulaireAction } from '@/components/action';
import { ListeRendezVous, OPTIONS_CANAL } from '@/components/rendez-vous';
import { Champ } from '@/components/formulaire';
import { Alerte, Carte, Chargement, EnTete, Selection } from '@/components/ui';
import type { RendezVous } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

export default function PageRendezVous() {
  const rdv = useApi<RendezVous[]>('/rendez-vous');
  return (
    <>
      <EnTete titre="Mes rendez-vous" />
      <div className="pile">
        <Carte titre="Demander un rendez-vous" id="demande">
          <FormulaireAction
            chemin="/rendez-vous"
            envoi="Envoyer ma demande"
            succes="Demande envoyée : votre conseiller la confirmera."
            construire={(f) => ({
              dateHeure: new Date(String(f.get('dateHeure'))).toISOString(),
              canal: f.get('canal'),
            })}
            libelles={{ dateHeure: 'Date et heure', canal: 'Canal' }}
            apres={rdv.recharger}
          >
            <div className="formulaire-ligne">
              <Champ
                name="dateHeure"
                libelle="Date et heure souhaitées"
                type="datetime-local"
                required
              />
              <Selection
                name="canal"
                libelle="Canal"
                options={OPTIONS_CANAL}
                defaultValue="AGENCE"
              />
            </div>
          </FormulaireAction>
        </Carte>
        <Carte titre="Mes rendez-vous" id="liste">
          {rdv.chargement && <Chargement />}
          {rdv.erreur && <Alerte>{rdv.erreur}</Alerte>}
          {rdv.donnees && (
            <ListeRendezVous
              rdv={rdv.donnees}
              recharger={rdv.recharger}
              actions={(r) =>
                ['DEMANDE', 'CONFIRME'].includes(r.statut) ? [['ANNULE', 'Annuler']] : []
              }
            />
          )}
        </Carte>
      </div>
    </>
  );
}
