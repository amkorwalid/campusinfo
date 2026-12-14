'use client';

import { AvecDossier } from '@/components/avec-dossier';
import { BoutonAction, FormulaireAction } from '@/components/action';
import {
  Alerte,
  Badge,
  Carte,
  Chargement,
  EnTete,
  Selection,
  Vide,
  ZoneTexte,
} from '@/components/ui';
import { Champ } from '@/components/formulaire';
import type { Bilan } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

const NIVEAUX = ['Baccalauréat', 'Bac +2', 'Licence (Bac +3)', 'Master (Bac +5)', 'Autre'];

/** Questions du bilan d'orientation : enregistrées telles quelles dans `reponses`. */
const CHAMPS = [
  'niveauActuel',
  'filiere',
  'paysSouhaites',
  'domaineSouhaite',
  'budget',
  'langues',
  'projet',
] as const;
const LIBELLES: Record<string, string> = {
  niveauActuel: 'Niveau actuel',
  filiere: 'Filière',
  paysSouhaites: 'Pays souhaités',
  domaineSouhaite: 'Domaine souhaité',
  budget: 'Budget annuel',
  langues: 'Langues',
  projet: 'Projet',
};

function Contenu({ dossierId, recharger }: { dossierId: string; recharger: () => void }) {
  const bilan = useApi<Bilan>(`/dossiers/${dossierId}/bilan`);
  if (bilan.chargement) return <Chargement />;
  if (bilan.erreur) return <Alerte>{bilan.erreur}</Alerte>;

  const b = bilan.donnees;
  const rafraichir = () => {
    bilan.recharger();
    recharger();
  };

  if (b?.dateSoumission) {
    const recos = b.programmesRecommandes;
    return (
      <div className="pile">
        <Carte titre="Mon bilan" id="bilan-soumis">
          <p>
            Bilan soumis. <Badge ton="succes">Envoyé à votre conseiller</Badge>
          </p>
          <dl>
            {CHAMPS.filter((c) => b.reponses[c]).map((c) => (
              <div key={c}>
                <dt>{LIBELLES[c]}</dt>
                <dd>{String(b.reponses[c])}</dd>
              </div>
            ))}
          </dl>
        </Carte>
        <Carte titre="Recommandations de mon conseiller" id="recommandations">
          {recos.length === 0 ? (
            <Vide>
              Votre conseiller prépare ses recommandations. Vous serez prévenu dès qu’elles sont
              prêtes.
            </Vide>
          ) : (
            <>
              <ul className="liste">
                {recos.map((p) => (
                  <li key={p.id}>
                    <strong>{p.intitule}</strong> ({p.niveau})
                    <br />
                    {p.universite.nom}, {p.universite.ville} — {p.universite.pays.nom}
                  </li>
                ))}
              </ul>
              {b.accepteParEtudiant === null ? (
                <div className="ligne">
                  <BoutonAction
                    chemin={`/dossiers/${dossierId}/bilan/reponse`}
                    corps={{ accepte: true }}
                    apres={rafraichir}
                  >
                    J’accepte ces recommandations
                  </BoutonAction>
                  <BoutonAction
                    chemin={`/dossiers/${dossierId}/bilan/reponse`}
                    corps={{ accepte: false }}
                    variante="secondaire"
                    apres={rafraichir}
                  >
                    Je les refuse
                  </BoutonAction>
                </div>
              ) : (
                <p>
                  Votre réponse :{' '}
                  <Badge ton={b.accepteParEtudiant ? 'succes' : 'erreur'}>
                    {b.accepteParEtudiant ? 'Acceptées' : 'Refusées'}
                  </Badge>
                </p>
              )}
            </>
          )}
        </Carte>
      </div>
    );
  }

  const valeur = (c: string) => (b?.reponses[c] as string | undefined) ?? '';
  return (
    <Carte titre="Mon bilan d’orientation" id="bilan">
      <p className="aide">
        Répondez librement : votre conseiller s’appuie sur ces réponses. Vous pouvez enregistrer et
        revenir plus tard.
      </p>
      <FormulaireAction
        chemin={`/dossiers/${dossierId}/bilan`}
        methode="PUT"
        garder
        envoi="Enregistrer le brouillon"
        succes="Brouillon enregistré."
        construire={(f) => ({
          reponses: Object.fromEntries(
            CHAMPS.map((c) => [c, String(f.get(c) ?? '').trim()]).filter(([, v]) => v),
          ),
        })}
        apres={rafraichir}
      >
        <Selection
          name="niveauActuel"
          libelle="Niveau actuel"
          vide="Choisir…"
          options={NIVEAUX.map((n) => ({ valeur: n, libelle: n }))}
          defaultValue={valeur('niveauActuel')}
        />
        <Champ name="filiere" libelle="Filière ou spécialité" defaultValue={valeur('filiere')} />
        <Champ
          name="paysSouhaites"
          libelle="Pays souhaités"
          aide="Par exemple : France, Canada"
          defaultValue={valeur('paysSouhaites')}
        />
        <Champ
          name="domaineSouhaite"
          libelle="Domaine d’études souhaité"
          defaultValue={valeur('domaineSouhaite')}
        />
        <Champ
          name="budget"
          libelle="Budget annuel (MAD)"
          inputMode="numeric"
          defaultValue={valeur('budget')}
        />
        <Champ name="langues" libelle="Langues parlées" defaultValue={valeur('langues')} />
        <ZoneTexte
          name="projet"
          libelle="Votre projet en quelques lignes"
          defaultValue={valeur('projet')}
        />
      </FormulaireAction>
      {b && (
        <p>
          <BoutonAction chemin={`/dossiers/${dossierId}/bilan/soumission`} apres={rafraichir}>
            Soumettre mon bilan
          </BoutonAction>
        </p>
      )}
      {!b && (
        <p className="aide">Enregistrez d’abord un brouillon pour pouvoir soumettre votre bilan.</p>
      )}
    </Carte>
  );
}

export default function PageBilan() {
  return (
    <>
      <EnTete titre="Bilan d’orientation" />
      <AvecDossier>
        {(d, recharger) => <Contenu dossierId={d.id} recharger={recharger} />}
      </AvecDossier>
    </>
  );
}
