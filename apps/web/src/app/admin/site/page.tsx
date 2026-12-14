'use client';

import { BoutonAction, FormulaireAction } from '@/components/action';
import { Champ } from '@/components/formulaire';
import { Alerte, Badge, Carte, Chargement, EnTete, Vide, ZoneTexte } from '@/components/ui';
import { formaterDate } from '@/lib/libelles';
import { useApi } from '@/lib/utiliser-api';

interface Temoignage {
  id: string;
  nom: string;
  destination: string | null;
  texte: string;
  accord: string | null;
  publie: boolean;
  ordre: number;
}

const CHAMPS_TEXTE: { cle: string; libelle: string; aide?: string; long?: boolean }[] = [
  { cle: 'accueil.titre', libelle: 'Titre de la page d’accueil' },
  { cle: 'accueil.sousTitre', libelle: 'Sous-titre', long: true },
  {
    cle: 'accueil.etapes',
    libelle: 'Étapes « Comment ça marche »',
    aide: 'Une étape par ligne, au format « Titre|Description ».',
    long: true,
  },
  { cle: 'contact.telephone', libelle: 'Téléphone' },
  { cle: 'contact.email', libelle: 'Email de contact' },
  { cle: 'contact.adresse', libelle: 'Adresse' },
  { cle: 'contact.horaires', libelle: 'Horaires d’ouverture' },
  {
    cle: 'chiffres.accompagnes',
    libelle: 'Chiffre : étudiants accompagnés',
    aide: 'Laissez vide tant que le chiffre n’est pas vérifié : rien ne s’affiche.',
  },
  { cle: 'chiffres.visas', libelle: 'Chiffre : visas obtenus' },
  { cle: 'chiffres.universites', libelle: 'Chiffre : universités partenaires' },
];

export default function PageSite() {
  const contenu = useApi<Record<string, string>>('/site/contenu');
  const temoignages = useApi<Temoignage[]>('/site/admin/temoignages');

  return (
    <>
      <EnTete
        titre="Contenu du site"
        sousTitre="Textes du site public (en français) et témoignages. Les destinations viennent du catalogue."
      />
      <div className="pile">
        <Carte titre="Textes" id="textes">
          {contenu.chargement && <Chargement />}
          {contenu.erreur && <Alerte>{contenu.erreur}</Alerte>}
          {contenu.donnees && (
            <FormulaireAction
              chemin="/site/contenu"
              methode="PUT"
              garder
              envoi="Enregistrer les textes"
              succes="Textes enregistrés : le site est mis à jour sous une minute."
              construire={(f) => ({
                valeurs: Object.fromEntries(
                  CHAMPS_TEXTE.map(({ cle }) => [cle, String(f.get(cle) ?? '')]),
                ),
              })}
              apres={contenu.recharger}
            >
              {CHAMPS_TEXTE.map((c) =>
                c.long ? (
                  <ZoneTexte
                    key={c.cle}
                    name={c.cle}
                    libelle={c.libelle}
                    aide={c.aide}
                    defaultValue={contenu.donnees![c.cle] ?? ''}
                    maxLength={2000}
                  />
                ) : (
                  <Champ
                    key={c.cle}
                    name={c.cle}
                    libelle={c.libelle}
                    aide={c.aide}
                    defaultValue={contenu.donnees![c.cle] ?? ''}
                    maxLength={2000}
                    prefixe="site"
                  />
                ),
              )}
            </FormulaireAction>
          )}
        </Carte>

        <Carte titre="Témoignages" id="temoignages">
          <p className="aide">
            Un témoignage ne peut être publié qu’avec la date de l’accord écrit de la personne.
          </p>
          {temoignages.chargement && <Chargement />}
          {temoignages.erreur && <Alerte>{temoignages.erreur}</Alerte>}
          {temoignages.donnees?.length === 0 && <Vide>Aucun témoignage.</Vide>}
          <ul className="liste">
            {temoignages.donnees?.map((t) => (
              <li key={t.id}>
                <div className="ligne-espacee">
                  <span>
                    <strong>{t.nom}</strong>
                    {t.destination ? ` — ${t.destination}` : ''}{' '}
                    {t.publie ? <Badge ton="succes">Publié</Badge> : <Badge>Brouillon</Badge>}
                    <br />
                    {t.texte}
                    <br />
                    <small className="aide">
                      {t.accord ? `Accord du ${formaterDate(t.accord)}` : 'Pas d’accord enregistré'}
                    </small>
                  </span>
                  <span className="ligne">
                    <BoutonAction
                      chemin={`/site/admin/temoignages/${t.id}`}
                      methode="PATCH"
                      corps={{ publie: !t.publie }}
                      variante="secondaire"
                      apres={temoignages.recharger}
                    >
                      {t.publie ? 'Dépublier' : 'Publier'}
                    </BoutonAction>
                    <BoutonAction
                      chemin={`/site/admin/temoignages/${t.id}`}
                      methode="DELETE"
                      variante="lien"
                      apres={temoignages.recharger}
                      confirmation="Supprimer ce témoignage ?"
                    >
                      Supprimer
                    </BoutonAction>
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <h3>Ajouter un témoignage</h3>
          <FormulaireAction
            chemin="/site/admin/temoignages"
            envoi="Ajouter"
            construire={(f) => ({
              nom: String(f.get('nom') ?? '').trim(),
              destination: String(f.get('destination') ?? '').trim() || null,
              texte: String(f.get('texte') ?? '').trim(),
              accord: String(f.get('accord') ?? '') || null,
              publie: f.get('publie') === 'on',
            })}
            libelles={{ nom: 'Nom', texte: 'Témoignage', accord: 'Date de l’accord' }}
            apres={temoignages.recharger}
          >
            <div className="formulaire-ligne">
              <Champ name="nom" libelle="Prénom (et initiale)" required prefixe="temoin" />
              <Champ name="destination" libelle="Destination" prefixe="temoin" />
              <Champ name="accord" libelle="Date de l’accord écrit" type="date" prefixe="temoin" />
            </div>
            <ZoneTexte name="texte" libelle="Témoignage" required maxLength={1000} />
            <label className="case">
              <input type="checkbox" name="publie" /> Publier tout de suite (exige la date de
              l’accord)
            </label>
          </FormulaireAction>
        </Carte>
      </div>
    </>
  );
}
