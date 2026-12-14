'use client';

import { TypeDocument } from '@campusinfo/shared';
import { useState } from 'react';
import { BoutonAction, FormulaireAction } from '@/components/action';
import { Champ } from '@/components/formulaire';
import { Alerte, Badge, Carte, Chargement, EnTete, Selection, Vide } from '@/components/ui';
import { LIBELLE_TYPE_DOCUMENT } from '@/lib/libelles';
import { useApi } from '@/lib/utiliser-api';

interface Pays {
  id: string;
  code: string;
  nom: string;
}
interface Universite {
  id: string;
  nom: string;
  ville: string;
}
interface Programme {
  id: string;
  intitule: string;
  niveau: string;
  universite: { id: string; nom: string };
}
interface DocumentRequis {
  id: string;
  type: keyof typeof LIBELLE_TYPE_DOCUMENT;
  obligatoire: boolean;
  validiteJours: number | null;
}

function Destination({ pays, recharger }: { pays: Pays; recharger: () => void }) {
  const universites = useApi<Universite[]>(`/catalogue/pays/${pays.id}/universites`);
  const programmes = useApi<Programme[]>(`/catalogue/programmes?paysId=${pays.id}`);
  const documents = useApi<DocumentRequis[]>(`/catalogue/pays/${pays.id}/documents-requis`);

  return (
    <div className="pile">
      <div className="grille">
        <Carte titre="Universités" id="universites">
          {(universites.donnees ?? []).length === 0 && <Vide>Aucune université.</Vide>}
          <ul className="liste">
            {universites.donnees?.map((u) => (
              <li key={u.id} className="ligne-espacee">
                <span>
                  {u.nom} — {u.ville}
                </span>
                <BoutonAction
                  chemin={`/catalogue/universites/${u.id}`}
                  methode="DELETE"
                  variante="lien"
                  apres={() => {
                    universites.recharger();
                    programmes.recharger();
                  }}
                  confirmation={`Supprimer ${u.nom} ?`}
                >
                  Supprimer
                </BoutonAction>
              </li>
            ))}
          </ul>
          <FormulaireAction
            chemin="/catalogue/universites"
            envoi="Ajouter l’université"
            construire={(f) => ({
              nom: String(f.get('nom') ?? '').trim(),
              ville: String(f.get('ville') ?? '').trim(),
              paysId: pays.id,
            })}
            libelles={{ nom: 'Nom', ville: 'Ville' }}
            apres={universites.recharger}
          >
            <div className="formulaire-ligne">
              <Champ name="nom" libelle="Nom" required prefixe="univ" />
              <Champ name="ville" libelle="Ville" required prefixe="univ" />
            </div>
          </FormulaireAction>
        </Carte>

        <Carte titre="Documents requis" id="documents-requis">
          {(documents.donnees ?? []).length === 0 && <Vide>Aucun document requis.</Vide>}
          <ul className="liste">
            {documents.donnees?.map((d) => (
              <li key={d.id} className="ligne-espacee">
                <span>
                  {LIBELLE_TYPE_DOCUMENT[d.type]}{' '}
                  {d.obligatoire ? (
                    <Badge ton="info">Obligatoire</Badge>
                  ) : (
                    <Badge>Facultatif</Badge>
                  )}
                  {d.validiteJours && (
                    <small className="aide"> · valable {d.validiteJours} jours</small>
                  )}
                </span>
                <BoutonAction
                  chemin={`/catalogue/documents-requis/${d.id}`}
                  methode="DELETE"
                  variante="lien"
                  apres={documents.recharger}
                  confirmation="Retirer ce document requis ?"
                >
                  Retirer
                </BoutonAction>
              </li>
            ))}
          </ul>
          <FormulaireAction
            chemin={`/catalogue/pays/${pays.id}/documents-requis`}
            envoi="Ajouter"
            construire={(f) => ({
              type: f.get('type'),
              obligatoire: f.get('obligatoire') === 'on',
              validiteJours: f.get('validiteJours') ? Number(f.get('validiteJours')) : null,
            })}
            libelles={{ type: 'Type', validiteJours: 'Validité' }}
            apres={documents.recharger}
          >
            <Selection
              name="type"
              libelle="Document"
              options={Object.values(TypeDocument).map((t) => ({
                valeur: t,
                libelle: LIBELLE_TYPE_DOCUMENT[t],
              }))}
            />
            <Champ
              name="validiteJours"
              libelle="Validité en jours (facultatif)"
              type="number"
              min="1"
              prefixe="docreq"
            />
            <label className="case">
              <input type="checkbox" name="obligatoire" defaultChecked /> Obligatoire
            </label>
          </FormulaireAction>
        </Carte>
      </div>

      <Carte titre="Programmes" id="programmes">
        {(programmes.donnees ?? []).length === 0 && <Vide>Aucun programme.</Vide>}
        <ul className="liste">
          {programmes.donnees?.map((p) => (
            <li key={p.id} className="ligne-espacee">
              <span>
                {p.intitule} ({p.niveau}) — {p.universite.nom}
              </span>
              <BoutonAction
                chemin={`/catalogue/programmes/${p.id}`}
                methode="DELETE"
                variante="lien"
                apres={programmes.recharger}
                confirmation={`Supprimer « ${p.intitule} » ?`}
              >
                Supprimer
              </BoutonAction>
            </li>
          ))}
        </ul>
        <FormulaireAction
          chemin="/catalogue/programmes"
          envoi="Ajouter le programme"
          construire={(f) => ({
            intitule: String(f.get('intitule') ?? '').trim(),
            niveau: String(f.get('niveau') ?? '').trim(),
            universiteId: f.get('universiteId'),
          })}
          libelles={{ intitule: 'Intitulé', niveau: 'Niveau', universiteId: 'Université' }}
          apres={programmes.recharger}
        >
          <div className="formulaire-ligne">
            <Champ name="intitule" libelle="Intitulé" required prefixe="prog" />
            <Champ name="niveau" libelle="Niveau (ex. Licence)" required prefixe="prog" />
            <Selection
              name="universiteId"
              libelle="Université"
              vide="Choisir…"
              required
              options={(universites.donnees ?? []).map((u) => ({ valeur: u.id, libelle: u.nom }))}
            />
          </div>
        </FormulaireAction>
      </Carte>
      <p>
        <BoutonAction
          chemin={`/catalogue/pays/${pays.id}`}
          methode="DELETE"
          variante="danger"
          apres={recharger}
          confirmation={`Supprimer le pays « ${pays.nom} » ?`}
        >
          Supprimer ce pays
        </BoutonAction>
      </p>
    </div>
  );
}

export default function PageCatalogue() {
  const pays = useApi<Pays[]>('/catalogue/pays');
  const [choix, setChoix] = useState('');
  const courant = pays.donnees?.find((p) => p.id === choix) ?? null;

  return (
    <>
      <EnTete
        titre="Catalogue"
        sousTitre="Destinations, universités, programmes et documents requis. Ce catalogue alimente aussi le site public."
      />
      {pays.chargement && <Chargement />}
      {pays.erreur && <Alerte>{pays.erreur}</Alerte>}
      <div className="pile">
        <Carte titre="Pays" id="pays">
          <Selection
            name="pays"
            libelle="Pays à gérer"
            vide="Choisir un pays…"
            value={choix}
            onChange={(e) => setChoix(e.target.value)}
            options={(pays.donnees ?? []).map((p) => ({
              valeur: p.id,
              libelle: `${p.nom} (${p.code})`,
            }))}
          />
          <FormulaireAction
            chemin="/catalogue/pays"
            envoi="Ajouter le pays"
            construire={(f) => ({
              code: String(f.get('code') ?? '').trim(),
              nom: String(f.get('nom') ?? '').trim(),
            })}
            libelles={{ code: 'Code ISO (2 lettres)', nom: 'Nom' }}
            apres={pays.recharger}
          >
            <div className="formulaire-ligne">
              <Champ name="nom" libelle="Nom du pays" required prefixe="pays" />
              <Champ
                name="code"
                libelle="Code ISO (2 lettres)"
                maxLength={2}
                minLength={2}
                required
                prefixe="pays"
              />
            </div>
          </FormulaireAction>
        </Carte>
        {courant && (
          <Destination
            key={courant.id}
            pays={courant}
            recharger={() => {
              setChoix('');
              pays.recharger();
            }}
          />
        )}
      </div>
    </>
  );
}
