'use client';

import { useState } from 'react';
import { BoutonAction, FormulaireAction } from '@/components/action';
import { BoutonVoir, EtatDocument, nomDocument } from '@/components/documents';
import { Champ } from '@/components/formulaire';
import { Alerte, Badge, Bouton, Carte, Chargement, Vide } from '@/components/ui';
import type { ListeDocuments } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

function Decision({
  dossierId,
  documentId,
  apres,
}: {
  dossierId: string;
  documentId: string;
  apres: () => void;
}) {
  const [mode, setMode] = useState<'rejet' | 'version' | null>(null);
  const base = `/dossiers/${dossierId}/documents/${documentId}`;
  return (
    <div className="pile">
      <div className="ligne">
        <BoutonAction chemin={base} methode="PATCH" corps={{ statut: 'VALIDE' }} apres={apres}>
          Valider
        </BoutonAction>
        <Bouton
          variante="secondaire"
          onClick={() => setMode(mode === 'rejet' ? null : 'rejet')}
          aria-expanded={mode === 'rejet'}
        >
          Refuser…
        </Bouton>
        <Bouton
          variante="secondaire"
          onClick={() => setMode(mode === 'version' ? null : 'version')}
          aria-expanded={mode === 'version'}
        >
          Demander une nouvelle version…
        </Bouton>
      </div>
      {mode === 'rejet' && (
        <FormulaireAction
          chemin={base}
          methode="PATCH"
          envoi="Confirmer le refus"
          construire={(f) => ({ statut: 'REJETE', motif: String(f.get('motif') ?? '').trim() })}
          libelles={{ motif: 'Motif' }}
          apres={() => {
            setMode(null);
            apres();
          }}
        >
          <Champ
            name="motif"
            libelle="Motif du refus (visible par l’étudiant)"
            required
            maxLength={1000}
            prefixe={`rejet-${documentId}`}
          />
        </FormulaireAction>
      )}
      {mode === 'version' && (
        <FormulaireAction
          chemin={`${base}/nouvelle-version`}
          envoi="Envoyer la demande"
          construire={(f) => ({ motif: String(f.get('motif') ?? '').trim() || undefined })}
          apres={() => {
            setMode(null);
            apres();
          }}
        >
          <Champ
            name="motif"
            libelle="Pourquoi (facultatif)"
            maxLength={1000}
            prefixe={`version-${documentId}`}
          />
        </FormulaireAction>
      )}
    </div>
  );
}

export function Documents({ dossierId }: { dossierId: string }) {
  const liste = useApi<ListeDocuments>(`/dossiers/${dossierId}/documents`);
  if (liste.chargement) return <Chargement />;
  if (liste.erreur) return <Alerte>{liste.erreur}</Alerte>;
  const documents = liste.donnees?.documents ?? [];
  return (
    <Carte
      titre={`Documents${liste.donnees?.destination ? ` — ${liste.donnees.destination.nom}` : ''}`}
      id="documents"
    >
      {!liste.donnees?.destination && (
        <Alerte ton="info">L’étudiant n’a pas encore choisi son pays de destination.</Alerte>
      )}
      {documents.length === 0 ? (
        <Vide>Aucun document.</Vide>
      ) : (
        <ul className="liste">
          {documents.map((d) => (
            <li key={d.id}>
              <div className="ligne-espacee">
                <strong>
                  {nomDocument(d)}{' '}
                  {d.documentRequis?.obligatoire && <Badge ton="info">Obligatoire</Badge>}
                </strong>
                <EtatDocument d={d} />
              </div>
              {d.version > 0 && (
                <div className="ligne">
                  <BoutonVoir dossierId={dossierId} documentId={d.id} />
                  {d.anciennesVersions.length > 0 && (
                    <small className="aide">
                      {d.anciennesVersions.length} ancienne(s) version(s)
                    </small>
                  )}
                </div>
              )}
              {d.statut === 'SOUMIS' && (
                <Decision dossierId={dossierId} documentId={d.id} apres={liste.recharger} />
              )}
              {d.statut === 'VALIDE' && (
                <FormulaireAction
                  chemin={`/dossiers/${dossierId}/documents/${d.id}/nouvelle-version`}
                  envoi="Demander une nouvelle version"
                  construire={(f) => ({ motif: String(f.get('motif') ?? '').trim() || undefined })}
                  apres={liste.recharger}
                >
                  <Champ
                    name="motif"
                    libelle="Motif (facultatif)"
                    maxLength={1000}
                    prefixe={`v-${d.id}`}
                  />
                </FormulaireAction>
              )}
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
}
