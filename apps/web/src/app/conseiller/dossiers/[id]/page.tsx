'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Documents } from '@/components/fiche/documents';
import { Facturation } from '@/components/fiche/facturation';
import {
  BilanFiche,
  CandidaturesFiche,
  SejourFiche,
  VisaFiche,
} from '@/components/fiche/parcours-dossier';
import { Statut } from '@/components/fiche/statut';
import { TachesFiche } from '@/components/fiche/taches';
import { Messagerie } from '@/components/messagerie';
import { Parcours } from '@/components/parcours';
import { Alerte, Badge, Carte, Chargement, EnTete } from '@/components/ui';
import { LIBELLE_STATUT_DOSSIER, tonDossier } from '@/lib/libelles';
import type { Candidature, Dossier } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

const ONGLETS = [
  ['statut', 'Statut'],
  ['bilan', 'Bilan'],
  ['documents', 'Documents'],
  ['candidatures', 'Candidatures'],
  ['visa', 'Visa'],
  ['sejour', 'Logement et accueil'],
  ['factures', 'Factures'],
  ['messages', 'Messages'],
  ['taches', 'Tâches'],
] as const;
type Onglet = (typeof ONGLETS)[number][0];

export default function FicheDossier() {
  const { id } = useParams<{ id: string }>();
  const dossier = useApi<Dossier>(`/dossiers/${id}`);
  const candidatures = useApi<Candidature[]>(`/dossiers/${id}/candidatures`);
  const [onglet, setOnglet] = useState<Onglet>('statut');

  if (dossier.chargement) return <Chargement />;
  if (dossier.introuvable) return <Alerte>Dossier introuvable.</Alerte>;
  if (dossier.erreur) return <Alerte>{dossier.erreur}</Alerte>;
  const d = dossier.donnees;
  if (!d) return null;

  return (
    <>
      <EnTete
        titre={`${d.etudiant.prenom} ${d.etudiant.nom}`}
        sousTitre={
          <>
            Dossier {d.reference} ·{' '}
            <Badge ton={tonDossier(d.statut)}>{LIBELLE_STATUT_DOSSIER[d.statut]}</Badge>
            {d.conseiller
              ? ` · conseiller : ${d.conseiller.prenom} ${d.conseiller.nom}`
              : ' · aucun conseiller assigné'}
          </>
        }
      />
      <Carte>
        <Parcours statut={d.statut} />
      </Carte>
      <div role="tablist" aria-label="Sections du dossier" className="onglets">
        {ONGLETS.map(([cle, libelle]) => (
          <button
            key={cle}
            type="button"
            role="tab"
            id={`onglet-${cle}`}
            aria-selected={onglet === cle}
            aria-controls="panneau"
            tabIndex={onglet === cle ? 0 : -1}
            className={onglet === cle ? 'onglet actif' : 'onglet'}
            onClick={() => setOnglet(cle)}
            onKeyDown={(e) => {
              const i = ONGLETS.findIndex(([c]) => c === onglet);
              if (e.key === 'ArrowRight') setOnglet(ONGLETS[(i + 1) % ONGLETS.length]![0]);
              if (e.key === 'ArrowLeft')
                setOnglet(ONGLETS[(i + ONGLETS.length - 1) % ONGLETS.length]![0]);
            }}
          >
            {libelle}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="panneau" aria-labelledby={`onglet-${onglet}`} className="panneau">
        {onglet === 'statut' && <Statut dossier={d} recharger={dossier.recharger} />}
        {onglet === 'bilan' && <BilanFiche dossierId={d.id} recharger={dossier.recharger} />}
        {onglet === 'documents' && <Documents dossierId={d.id} />}
        {onglet === 'candidatures' && (
          <CandidaturesFiche
            dossierId={d.id}
            candidatures={candidatures.donnees ?? []}
            recharger={candidatures.recharger}
          />
        )}
        {onglet === 'visa' && <VisaFiche dossierId={d.id} />}
        {onglet === 'sejour' && <SejourFiche dossierId={d.id} />}
        {onglet === 'factures' && <Facturation dossierId={d.id} />}
        {onglet === 'messages' && (
          <Carte id="messagerie">
            <Messagerie dossierId={d.id} />
          </Carte>
        )}
        {onglet === 'taches' && <TachesFiche dossierId={d.id} />}
      </div>
    </>
  );
}
