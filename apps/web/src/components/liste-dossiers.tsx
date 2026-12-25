'use client';

import type { StatutDossier } from '@campusinfo/shared';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  Alerte,
  Badge,
  Carte,
  Chargement,
  EnTete,
  Selection,
  Tableau,
  Vide,
} from '@/components/ui';
import { Champ } from '@/components/formulaire';
import { LIBELLE_STATUT_DOSSIER, formaterDate, tonDossier } from '@/lib/libelles';
import type { Dossier } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

const ACTIFS: StatutDossier[] = [
  'BILAN_EN_COURS',
  'RECOMMANDATIONS_PROPOSEES',
  'ATTENTE_ACOMPTE',
  'DOCUMENTS_EN_COLLECTE',
  'CANDIDATURES_EN_COURS',
  'ATTENTE_REPONSES',
  'CHOIX_OFFRE',
  'VISA_EN_COURS',
];

export function ListeDossiers({ titre }: { titre: string }) {
  const dossiers = useApi<Dossier[]>('/dossiers');
  const [statut, setStatut] = useState('');
  const [recherche, setRecherche] = useState('');

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return (dossiers.donnees ?? []).filter(
      (d) =>
        (!statut || d.statut === statut) &&
        (!q || `${d.reference} ${d.etudiant.prenom} ${d.etudiant.nom}`.toLowerCase().includes(q)),
    );
  }, [dossiers.donnees, statut, recherche]);

  const tous = dossiers.donnees ?? [];
  const compte = (s: StatutDossier[]) => tous.filter((d) => s.includes(d.statut)).length;

  return (
    <>
      <EnTete titre={titre} />
      {dossiers.chargement && <Chargement />}
      {dossiers.erreur && <Alerte>{dossiers.erreur}</Alerte>}
      {dossiers.donnees && (
        <>
          <div className="grille-stats">
            <div className="stat">
              <strong>{compte(ACTIFS)}</strong>
              <span>dossiers actifs</span>
            </div>
            <div className="stat stat-attention">
              <strong>{compte(['RECOMMANDATIONS_PROPOSEES', 'BILAN_EN_COURS'])}</strong>
              <span>bilans à traiter</span>
            </div>
            <div className="stat stat-attention">
              <strong>{compte(['DOCUMENTS_EN_COLLECTE'])}</strong>
              <span>en collecte de documents</span>
            </div>
            <div className="stat">
              <strong>{compte(['VISA_EN_COURS'])}</strong>
              <span>visas en cours</span>
            </div>
          </div>
          <Carte id="liste">
            <div className="formulaire-ligne">
              <Champ
                name="recherche"
                libelle="Rechercher (nom ou référence)"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                prefixe="liste"
              />
              <Selection
                name="statut"
                libelle="Statut"
                vide="Tous les statuts"
                value={statut}
                onChange={(e) => setStatut(e.target.value)}
                options={Object.entries(LIBELLE_STATUT_DOSSIER).map(([valeur, libelle]) => ({
                  valeur,
                  libelle,
                }))}
              />
            </div>
            {filtres.length === 0 ? (
              <Vide>Aucun dossier ne correspond.</Vide>
            ) : (
              <Tableau
                legende="Dossiers"
                entetes={['Référence', 'Étudiant', 'Statut', 'Ouvert le', 'Conseiller']}
              >
                {filtres.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <Link href={`/conseiller/dossiers/${d.id}`}>{d.reference}</Link>
                    </td>
                    <td>
                      {d.etudiant.prenom} {d.etudiant.nom}
                    </td>
                    <td>
                      <Badge ton={tonDossier(d.statut)}>{LIBELLE_STATUT_DOSSIER[d.statut]}</Badge>
                    </td>
                    <td>{formaterDate(d.dateOuverture)}</td>
                    <td>
                      {d.conseiller ? (
                        `${d.conseiller.prenom} ${d.conseiller.nom}`
                      ) : (
                        <Badge ton="attention">À assigner</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </Tableau>
            )}
          </Carte>
        </>
      )}
    </>
  );
}
