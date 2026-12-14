'use client';

import { useState } from 'react';
import { StatutCandidature, StatutDemande, StatutVisa } from '@campusinfo/shared';
import { BoutonAction, FormulaireAction } from '@/components/action';
import { Champ } from '@/components/formulaire';
import { Alerte, Badge, Carte, Chargement, Selection, Vide } from '@/components/ui';
import {
  formaterDate,
  LIBELLE_STATUT_CANDIDATURE,
  LIBELLE_STATUT_DEMANDE,
  LIBELLE_STATUT_VISA,
} from '@/lib/libelles';
import type { AccueilAeroport, Bilan, Candidature, Logement, Programme, Visa } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

interface ProgrammeCatalogue extends Programme {
  id: string;
}

const libelleProgramme = (p: Programme) =>
  `${p.intitule} (${p.niveau}) — ${p.universite.nom}, ${p.universite.pays.nom}`;

export function BilanFiche({ dossierId, recharger }: { dossierId: string; recharger: () => void }) {
  const bilan = useApi<Bilan>(`/dossiers/${dossierId}/bilan`);
  const programmes = useApi<ProgrammeCatalogue[]>('/catalogue/programmes');
  if (bilan.chargement) return <Chargement />;
  if (bilan.erreur) return <Alerte>{bilan.erreur}</Alerte>;
  const b = bilan.donnees;
  if (!b)
    return (
      <Carte titre="Bilan d’orientation">
        <Vide>L’étudiant n’a pas encore commencé son bilan.</Vide>
      </Carte>
    );
  const choisis = new Set(b.programmesRecommandes.map((p) => p.id));

  return (
    <div className="grille">
      <Carte titre="Réponses de l’étudiant" id="reponses">
        {b.dateSoumission ? (
          <Badge ton="succes">Soumis le {formaterDate(b.dateSoumission)}</Badge>
        ) : (
          <Badge ton="attention">Brouillon</Badge>
        )}
        <dl>
          {Object.entries(b.reponses).map(([cle, valeur]) => (
            <div key={cle}>
              <dt>{cle}</dt>
              <dd>{String(valeur)}</dd>
            </div>
          ))}
        </dl>
      </Carte>
      <Carte titre="Recommandations" id="recommandations">
        {b.accepteParEtudiant !== null && (
          <p>
            Réponse de l’étudiant :{' '}
            <Badge ton={b.accepteParEtudiant ? 'succes' : 'erreur'}>
              {b.accepteParEtudiant ? 'Acceptées' : 'Refusées'}
            </Badge>
          </p>
        )}
        {b.dateSoumission && b.accepteParEtudiant === null ? (
          <FormulaireAction
            chemin={`/dossiers/${dossierId}/bilan/recommandations`}
            methode="PUT"
            garder
            envoi="Enregistrer les recommandations"
            succes="Recommandations enregistrées."
            construire={(f) => ({ programmeIds: f.getAll('programmeIds') })}
            apres={() => {
              bilan.recharger();
              recharger();
            }}
          >
            <fieldset>
              <legend>Programmes recommandés</legend>
              {(programmes.donnees ?? []).map((p) => (
                <label key={p.id} className="case">
                  <input
                    type="checkbox"
                    name="programmeIds"
                    value={p.id}
                    defaultChecked={choisis.has(p.id)}
                  />
                  {libelleProgramme(p)}
                </label>
              ))}
            </fieldset>
          </FormulaireAction>
        ) : (
          <ul className="liste">
            {b.programmesRecommandes.map((p) => (
              <li key={p.id}>{libelleProgramme(p)}</li>
            ))}
            {b.programmesRecommandes.length === 0 && <Vide>Aucune recommandation.</Vide>}
          </ul>
        )}
      </Carte>
    </div>
  );
}

export function CandidaturesFiche({
  dossierId,
  candidatures,
  recharger,
}: {
  dossierId: string;
  candidatures: Candidature[];
  recharger: () => void;
}) {
  const programmes = useApi<ProgrammeCatalogue[]>('/catalogue/programmes');
  return (
    <div className="grille">
      <Carte titre="Candidatures" id="candidatures">
        {candidatures.length === 0 && <Vide>Aucune candidature.</Vide>}
        <ul className="liste">
          {candidatures.map((c) => (
            <li key={c.id}>
              <div className="ligne-espacee">
                <span>{libelleProgramme(c.programme)}</span>
                <span>
                  <Badge ton="info">{LIBELLE_STATUT_CANDIDATURE[c.statut]}</Badge>{' '}
                  {c.offreChoisie && <Badge ton="succes">Offre choisie</Badge>}
                </span>
              </div>
              <FormulaireAction
                chemin={`/dossiers/${dossierId}/candidatures/${c.id}`}
                methode="PATCH"
                garder
                envoi="Mettre à jour"
                construire={(f) => ({ statut: f.get('statut') })}
                apres={recharger}
              >
                <Selection
                  name={`statut`}
                  libelle="Nouveau statut"
                  defaultValue={c.statut}
                  options={Object.values(StatutCandidature).map((s) => ({
                    valeur: s,
                    libelle: LIBELLE_STATUT_CANDIDATURE[s],
                  }))}
                />
              </FormulaireAction>
            </li>
          ))}
        </ul>
      </Carte>
      <Carte titre="Ajouter une candidature" id="ajout-candidature">
        <FormulaireAction
          chemin={`/dossiers/${dossierId}/candidatures`}
          envoi="Ajouter"
          construire={(f) => ({ programmeId: f.get('programmeId') })}
          apres={recharger}
        >
          <Selection
            name="programmeId"
            libelle="Programme"
            vide="Choisir…"
            required
            options={(programmes.donnees ?? []).map((p) => ({
              valeur: p.id,
              libelle: libelleProgramme(p),
            }))}
          />
        </FormulaireAction>
      </Carte>
    </div>
  );
}

export function VisaFiche({ dossierId }: { dossierId: string }) {
  const visas = useApi<Visa[]>(`/dossiers/${dossierId}/visas`);
  const [motif, setMotif] = useState('');
  if (visas.chargement) return <Chargement />;
  if (visas.erreur) return <Alerte>{visas.erreur}</Alerte>;
  const base = `/dossiers/${dossierId}/visas`;
  const derniere = visas.donnees?.at(-1);

  return (
    <div className="pile">
      {(visas.donnees ?? []).length === 0 && (
        <Carte titre="Visa" id="visa-vide">
          <Vide>
            La demande de visa s’ouvre automatiquement quand l’étudiant choisit son offre.
          </Vide>
        </Carte>
      )}
      {(visas.donnees ?? []).map((v) => (
        <Carte key={v.id} titre={`Visa — tentative ${v.tentative}`} id={`visa-${v.id}`}>
          <p>
            <Badge
              ton={v.statut === 'ACCORDE' ? 'succes' : v.statut === 'REFUSE' ? 'erreur' : 'info'}
            >
              {LIBELLE_STATUT_VISA[v.statut]}
            </Badge>
            {v.motifRefus && <> · {v.motifRefus}</>}
          </p>
          <FormulaireAction
            chemin={`${base}/${v.id}`}
            methode="PATCH"
            garder
            envoi="Mettre à jour"
            construire={(f) => ({
              statut: f.get('statut'),
              motifRefus: String(f.get('motifRefus') ?? '').trim() || undefined,
            })}
            libelles={{ statut: 'Statut', motifRefus: 'Motif du refus' }}
            apres={visas.recharger}
          >
            <Selection
              name="statut"
              libelle="Statut"
              defaultValue={v.statut}
              onChange={(e) => setMotif(e.target.value)}
              options={Object.values(StatutVisa).map((s) => ({
                valeur: s,
                libelle: LIBELLE_STATUT_VISA[s],
              }))}
            />
            {(motif === 'REFUSE' || v.statut === 'REFUSE') && (
              <Champ name="motifRefus" libelle="Motif du refus" prefixe={`visa-${v.id}`} />
            )}
          </FormulaireAction>
          <h3>Étapes</h3>
          <ul className="liste">
            {v.etapes.map((e) => (
              <li key={e.id} className="ligne-espacee">
                <span>
                  {e.faite ? '✅' : '⬜'} {e.libelle}
                  {e.echeance && (
                    <small className="aide"> · avant le {formaterDate(e.echeance)}</small>
                  )}
                </span>
                <span className="ligne">
                  <BoutonAction
                    chemin={`${base}/${v.id}/etapes/${e.id}`}
                    methode="PATCH"
                    corps={{ faite: !e.faite }}
                    variante="secondaire"
                    apres={visas.recharger}
                  >
                    {e.faite ? 'Rouvrir' : 'Marquer faite'}
                  </BoutonAction>
                  <BoutonAction
                    chemin={`${base}/${v.id}/etapes/${e.id}`}
                    methode="DELETE"
                    variante="lien"
                    apres={visas.recharger}
                    confirmation="Supprimer cette étape ?"
                  >
                    Supprimer
                  </BoutonAction>
                </span>
              </li>
            ))}
          </ul>
          <FormulaireAction
            chemin={`${base}/${v.id}/etapes`}
            envoi="Ajouter l’étape"
            construire={(f) => ({ libelle: String(f.get('libelle') ?? '').trim() })}
            apres={visas.recharger}
          >
            <Champ name="libelle" libelle="Nouvelle étape" required prefixe={`etape-${v.id}`} />
          </FormulaireAction>
        </Carte>
      ))}
      {derniere?.statut === 'REFUSE' && (
        <p>
          <BoutonAction chemin={base} apres={visas.recharger} variante="secondaire">
            Ouvrir une nouvelle tentative
          </BoutonAction>
        </p>
      )}
    </div>
  );
}

export function SejourFiche({ dossierId }: { dossierId: string }) {
  const logement = useApi<Logement>(`/dossiers/${dossierId}/logement`);
  const accueil = useApi<AccueilAeroport>(`/dossiers/${dossierId}/accueil-aeroport`);
  const options = Object.values(StatutDemande).map((s) => ({
    valeur: s,
    libelle: LIBELLE_STATUT_DEMANDE[s],
  }));
  return (
    <div className="grille">
      <Carte titre="Logement" id="logement">
        {!logement.donnees ? (
          <Vide>Aucune demande de logement.</Vide>
        ) : (
          <>
            <p>
              Ville : {logement.donnees.ville}
              {logement.donnees.budgetMax && <> · budget max. {logement.donnees.budgetMax} MAD</>}
            </p>
            <FormulaireAction
              chemin={`/dossiers/${dossierId}/logement`}
              methode="PATCH"
              garder
              envoi="Mettre à jour"
              construire={(f) => ({
                statut: f.get('statut'),
                optionChoisie: String(f.get('optionChoisie') ?? '').trim() || undefined,
              })}
              apres={logement.recharger}
            >
              <Selection
                name="statut"
                libelle="Statut"
                options={options}
                defaultValue={logement.donnees.statut}
              />
              <Champ
                name="optionChoisie"
                libelle="Proposition retenue"
                defaultValue={logement.donnees.optionChoisie ?? ''}
                prefixe="logement"
              />
            </FormulaireAction>
          </>
        )}
      </Carte>
      <Carte titre="Accueil à l’aéroport" id="accueil">
        {!accueil.donnees ? (
          <Vide>Aucune demande d’accueil.</Vide>
        ) : (
          <>
            <p>
              Vol {accueil.donnees.numeroVol ?? '—'}
              {accueil.donnees.dateArrivee && (
                <> · arrivée le {formaterDate(accueil.donnees.dateArrivee)}</>
              )}
            </p>
            <FormulaireAction
              chemin={`/dossiers/${dossierId}/accueil-aeroport`}
              methode="PATCH"
              garder
              envoi="Mettre à jour"
              construire={(f) => ({ statut: f.get('statut') })}
              apres={accueil.recharger}
            >
              <Selection
                name="statut"
                libelle="Statut"
                options={options}
                defaultValue={accueil.donnees.statut}
              />
            </FormulaireAction>
          </>
        )}
      </Carte>
    </div>
  );
}
