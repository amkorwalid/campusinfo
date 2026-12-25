'use client';

import { AvecDossier } from '@/components/avec-dossier';
import { EnvoiDocument, EtatDocument, nomDocument, BoutonVoir } from '@/components/documents';
import { Alerte, Badge, Carte, Chargement, EnTete, Selection, Vide } from '@/components/ui';
import { FormulaireAction } from '@/components/action';
import type { ListeDocuments } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

interface Pays {
  id: string;
  nom: string;
}

function Contenu({ dossierId }: { dossierId: string }) {
  const liste = useApi<ListeDocuments>(`/dossiers/${dossierId}/documents`);
  const pays = useApi<Pays[]>('/catalogue/pays');
  if (liste.chargement) return <Chargement />;
  if (liste.erreur) return <Alerte>{liste.erreur}</Alerte>;
  if (!liste.donnees) return null;
  const { destination, documents } = liste.donnees;

  return (
    <div className="pile">
      <Carte titre="Pays de destination" id="destination">
        <p>
          {destination ? (
            <>
              Destination actuelle : <strong>{destination.nom}</strong>. Changer de pays recalcule
              la liste des documents demandés.
            </>
          ) : (
            'Choisissez votre pays de destination : la liste des documents à fournir en dépend.'
          )}
        </p>
        <FormulaireAction
          chemin={`/dossiers/${dossierId}/destination`}
          methode="PUT"
          garder
          envoi="Enregistrer la destination"
          construire={(f) => ({ paysId: f.get('paysId') })}
          apres={liste.recharger}
        >
          <Selection
            name="paysId"
            libelle="Pays"
            vide="Choisir…"
            required
            defaultValue={destination?.id ?? ''}
            options={(pays.donnees ?? []).map((p) => ({ valeur: p.id, libelle: p.nom }))}
          />
        </FormulaireAction>
      </Carte>

      <Carte titre="Mes documents" id="documents">
        {documents.length === 0 ? (
          <Vide>Aucun document demandé pour le moment.</Vide>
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
                <div className="ligne">
                  {d.version > 0 && <BoutonVoir dossierId={dossierId} documentId={d.id} />}
                  {d.statut !== 'VALIDE' && d.statut !== 'SOUMIS' && (
                    <EnvoiDocument
                      dossierId={dossierId}
                      type={d.type}
                      libelleBouton={
                        d.version > 0 ? 'Envoyer une nouvelle version' : 'Choisir un fichier'
                      }
                      apres={liste.recharger}
                    />
                  )}
                </div>
                {d.anciennesVersions.length > 0 && (
                  <small className="aide">
                    {d.anciennesVersions.length} version(s) précédente(s) conservée(s).
                  </small>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="aide">
          Formats acceptés : PDF, JPEG, PNG. Les fichiers sont chiffrés et visibles seulement par
          vous et votre conseiller.
        </p>
      </Carte>

      <Carte titre="Autre document" id="autre">
        <EnvoiDocument
          dossierId={dossierId}
          type="AUTRE"
          libelleBouton="Ajouter un autre document"
          apres={liste.recharger}
        />
      </Carte>
    </div>
  );
}

export default function PageDocuments() {
  return (
    <>
      <EnTete titre="Mes documents" />
      <AvecDossier>{(d) => <Contenu dossierId={d.id} />}</AvecDossier>
    </>
  );
}
