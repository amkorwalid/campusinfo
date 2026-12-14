'use client';

import { AvecDossier } from '@/components/avec-dossier';
import { FormulaireAction } from '@/components/action';
import { Champ } from '@/components/formulaire';
import { Badge, Carte, Chargement, EnTete } from '@/components/ui';
import { formaterDateHeure, LIBELLE_STATUT_DEMANDE } from '@/lib/libelles';
import type { AccueilAeroport, Logement } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

function Contenu({ dossierId }: { dossierId: string }) {
  const logement = useApi<Logement>(`/dossiers/${dossierId}/logement`);
  const accueil = useApi<AccueilAeroport>(`/dossiers/${dossierId}/accueil-aeroport`);
  if (logement.chargement || accueil.chargement) return <Chargement />;
  const l = logement.donnees;
  const a = accueil.donnees;
  const modifiableL = !l || l.statut === 'DEMANDEE';
  const modifiableA = !a || a.statut === 'DEMANDEE';

  return (
    <div className="grille">
      <Carte titre="Logement" id="logement">
        {l && (
          <p>
            <Badge ton={l.statut === 'CONFIRMEE' ? 'succes' : 'info'}>
              {LIBELLE_STATUT_DEMANDE[l.statut]}
            </Badge>
            {l.optionChoisie && <> · Proposition : {l.optionChoisie}</>}
          </p>
        )}
        {modifiableL ? (
          <FormulaireAction
            chemin={`/dossiers/${dossierId}/logement`}
            methode="PUT"
            garder
            envoi={l ? 'Modifier ma demande' : 'Demander un logement'}
            construire={(f) => ({
              ville: String(f.get('ville') ?? '').trim(),
              budgetMax: f.get('budgetMax') ? Number(f.get('budgetMax')) : null,
            })}
            libelles={{ ville: 'Ville', budgetMax: 'Budget maximum' }}
            apres={logement.recharger}
          >
            <Champ
              name="ville"
              libelle="Ville"
              required
              defaultValue={l?.ville ?? ''}
              prefixe="logement"
            />
            <Champ
              name="budgetMax"
              libelle="Budget mensuel maximum"
              type="number"
              min="0"
              defaultValue={l?.budgetMax ?? ''}
              prefixe="logement"
            />
          </FormulaireAction>
        ) : (
          l && <p>Ville : {l.ville}</p>
        )}
      </Carte>

      <Carte titre="Accueil à l’aéroport" id="accueil">
        {a && (
          <p>
            <Badge ton={a.statut === 'CONFIRMEE' ? 'succes' : 'info'}>
              {LIBELLE_STATUT_DEMANDE[a.statut]}
            </Badge>
            {a.dateArrivee && <> · arrivée le {formaterDateHeure(a.dateArrivee)}</>}
          </p>
        )}
        {modifiableA ? (
          <FormulaireAction
            chemin={`/dossiers/${dossierId}/accueil-aeroport`}
            methode="PUT"
            garder
            envoi={a ? 'Modifier ma demande' : 'Demander un accueil'}
            construire={(f) => ({
              numeroVol: String(f.get('numeroVol') ?? '').trim() || null,
              dateArrivee: f.get('dateArrivee')
                ? new Date(String(f.get('dateArrivee'))).toISOString()
                : null,
            })}
            libelles={{ numeroVol: 'Numéro de vol', dateArrivee: 'Date d’arrivée' }}
            apres={accueil.recharger}
          >
            <Champ
              name="numeroVol"
              libelle="Numéro de vol"
              defaultValue={a?.numeroVol ?? ''}
              prefixe="accueil"
            />
            <Champ
              name="dateArrivee"
              libelle="Date et heure d’arrivée"
              type="datetime-local"
              defaultValue={a?.dateArrivee ? a.dateArrivee.slice(0, 16) : ''}
              prefixe="accueil"
            />
          </FormulaireAction>
        ) : (
          a && <p>Vol {a.numeroVol ?? '—'}</p>
        )}
      </Carte>
    </div>
  );
}

export default function PageLogement() {
  return (
    <>
      <EnTete
        titre="Logement et accueil"
        sousTitre="Ces services sont proposés une fois l’offre choisie."
      />
      <AvecDossier>{(d) => <Contenu dossierId={d.id} />}</AvecDossier>
    </>
  );
}
