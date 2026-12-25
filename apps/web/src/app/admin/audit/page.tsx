'use client';

import { useState } from 'react';
import { Champ } from '@/components/formulaire';
import {
  Alerte,
  Bouton,
  Carte,
  Chargement,
  EnTete,
  Selection,
  Tableau,
  Vide,
} from '@/components/ui';
import { appelerApi, messageErreur } from '@/lib/api';
import { formaterDateHeure } from '@/lib/libelles';
import { useApi } from '@/lib/utiliser-api';

interface Ligne {
  id: string;
  action: string;
  entite: string;
  entiteId: string | null;
  adresseIP: string | null;
  date: string;
  acteur: { id: string; prenom: string; nom: string; role: string };
}

const LIBELLES_ACTION: Record<string, string> = {
  DOCUMENT_CONSULTE: 'Document consulté',
  RECU_CONSULTE: 'Reçu consulté',
  PAIEMENT_ENREGISTRE: 'Paiement enregistré',
  FACTURE_EMISE: 'Facture émise',
  FACTURE_ANNULEE: 'Facture annulée',
  UTILISATEUR_CREE: 'Compte créé',
  UTILISATEUR_DESACTIVE: 'Compte désactivé',
  UTILISATEUR_REACTIVE: 'Compte réactivé',
  EXPORT_CSV: 'Export CSV',
  OFFRE_CHOISIE: 'Offre choisie',
  CANDIDATURE_CREEE: 'Candidature créée',
};

interface Page {
  lignes: Ligne[];
  curseurSuivant: string | null;
}

function PageJournal({ filtres }: { filtres: { actions: string[]; entites: string[] } }) {
  const [action, setAction] = useState('');
  const [entite, setEntite] = useState('');
  const [du, setDu] = useState('');
  const [au, setAu] = useState('');
  const [extra, setExtra] = useState<{
    cle: string;
    lignes: Ligne[];
    curseur: string | null;
  } | null>(null);
  const [plusEnCours, setPlusEnCours] = useState(false);
  const [erreurPlus, setErreurPlus] = useState<string | null>(null);

  const requete = new URLSearchParams({
    ...(action && { action }),
    ...(entite && { entite }),
    ...(du && { du }),
    ...(au && { au }),
  });
  const cle = requete.toString();
  const premiere = useApi<Page>(`/admin/audit?${cle}`);

  // Les pages suivantes ne valent que pour le filtre courant : un autre filtre les écarte.
  const suite = extra?.cle === cle ? extra : null;
  const lignes = [...(premiere.donnees?.lignes ?? []), ...(suite?.lignes ?? [])];
  const curseur = suite ? suite.curseur : (premiere.donnees?.curseurSuivant ?? null);
  const chargement = premiere.chargement;
  const erreur = premiere.erreur ?? erreurPlus;

  const chargerPlus = async () => {
    if (!curseur) return;
    setPlusEnCours(true);
    setErreurPlus(null);
    const r = await appelerApi<Page>(
      `/admin/audit?${new URLSearchParams({ ...Object.fromEntries(requete), avant: curseur }).toString()}`,
    );
    setPlusEnCours(false);
    if (!r.ok) return setErreurPlus(messageErreur(r));
    setExtra({
      cle,
      lignes: [...(suite?.lignes ?? []), ...r.donnees.lignes],
      curseur: r.donnees.curseurSuivant,
    });
  };

  const urlCsv = `${process.env.NEXT_PUBLIC_API_URL}/admin/exports/journal.csv?${cle}`;

  return (
    <>
      <EnTete
        titre="Journal d’audit"
        sousTitre="Consultations de documents, paiements enregistrés, décisions et changements de droits."
        actions={
          <a className="bouton bouton-secondaire" href={urlCsv}>
            Exporter (CSV)
          </a>
        }
      />
      <Carte id="journal">
        <div className="formulaire-ligne">
          <Selection
            name="action"
            libelle="Action"
            vide="Toutes"
            value={action}
            onChange={(e) => setAction(e.target.value)}
            options={filtres.actions.map((a) => ({ valeur: a, libelle: LIBELLES_ACTION[a] ?? a }))}
          />
          <Selection
            name="entite"
            libelle="Élément"
            vide="Tous"
            value={entite}
            onChange={(e) => setEntite(e.target.value)}
            options={filtres.entites.map((e) => ({ valeur: e, libelle: e }))}
          />
          <Champ
            name="du"
            libelle="Du"
            type="date"
            value={du}
            onChange={(e) => setDu(e.target.value)}
            prefixe="audit"
          />
          <Champ
            name="au"
            libelle="Au"
            type="date"
            value={au}
            onChange={(e) => setAu(e.target.value)}
            prefixe="audit"
          />
        </div>
        {chargement && <Chargement />}
        {erreur && <Alerte>{erreur}</Alerte>}
        {!chargement && !erreur && lignes.length === 0 && <Vide>Aucune entrée.</Vide>}
        {lignes.length > 0 && (
          <Tableau
            legende="Journal d’audit"
            entetes={['Date', 'Action', 'Élément', 'Acteur', 'Adresse IP']}
          >
            {lignes.map((l) => (
              <tr key={l.id}>
                <td>{formaterDateHeure(l.date)}</td>
                <td>{LIBELLES_ACTION[l.action] ?? l.action}</td>
                <td>{l.entite}</td>
                <td>
                  {l.acteur.prenom} {l.acteur.nom}
                </td>
                <td>{l.adresseIP ?? '—'}</td>
              </tr>
            ))}
          </Tableau>
        )}
        {curseur && (
          <p>
            <Bouton variante="secondaire" disabled={plusEnCours} onClick={() => void chargerPlus()}>
              Charger plus
            </Bouton>
          </p>
        )}
      </Carte>
    </>
  );
}

export default function PageAudit() {
  const filtres = useApi<{ actions: string[]; entites: string[] }>('/admin/audit/filtres');
  if (filtres.chargement) return <Chargement />;
  if (filtres.erreur) return <Alerte>{filtres.erreur}</Alerte>;
  return filtres.donnees ? <PageJournal filtres={filtres.donnees} /> : null;
}
