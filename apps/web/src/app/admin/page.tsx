'use client';

import type { StatutDossier } from '@campusinfo/shared';
import Link from 'next/link';
import { Alerte, Badge, Carte, Chargement, EnTete, Tableau, Vide } from '@/components/ui';
import {
  LIBELLE_MODE_PAIEMENT,
  LIBELLE_STATUT_DOSSIER,
  formaterDate,
  formaterMontant,
  tonDossier,
} from '@/lib/libelles';
import { useApi } from '@/lib/utiliser-api';

interface Pilotage {
  dossiersParStatut: { statut: StatutDossier; nombre: number }[];
  chargeConseillers: { id: string; prenom: string; nom: string; dossiersActifs: number }[];
  dossiersSansConseiller: number;
  encaissements: {
    moisCourant: string;
    parMois: { mois: string; montant: string }[];
    parMode: { mode: keyof typeof LIBELLE_MODE_PAIEMENT; montant: string }[];
  };
  facturesImpayees: {
    nombre: number;
    montantRestant: string;
    plusAnciennes: {
      id: string;
      numero: string;
      dossierId: string;
      reference: string;
      etudiant: string;
      dateEmission: string;
      resteDu: string;
    }[];
  };
  documentsAValider: number;
  rendezVousAVenir: number;
}

/** Barres horizontales : la valeur est toujours écrite en toutes lettres à côté (jamais la couleur seule). */
function Barres({
  lignes,
  unite = '',
}: {
  lignes: { libelle: string; valeur: number; texte?: string }[];
  unite?: string;
}) {
  const max = Math.max(1, ...lignes.map((l) => l.valeur));
  return (
    <ul className="barres">
      {lignes.map((l) => (
        <li key={l.libelle}>
          <span className="barres-libelle">{l.libelle}</span>
          <span className="barres-piste" aria-hidden="true">
            <span className="barres-barre" style={{ width: `${(l.valeur / max) * 100}%` }} />
          </span>
          <span className="barres-valeur">
            {l.texte ?? l.valeur}
            {unite}
          </span>
        </li>
      ))}
    </ul>
  );
}

const MOIS = new Intl.DateTimeFormat('fr-MA', { month: 'short', year: '2-digit', timeZone: 'UTC' });

export default function Pilotage() {
  const p = useApi<Pilotage>('/admin/pilotage');
  if (p.chargement) return <Chargement />;
  if (p.erreur) return <Alerte>{p.erreur}</Alerte>;
  const d = p.donnees;
  if (!d) return null;

  const actifs = d.dossiersParStatut
    .filter((s) => !['ARCHIVE', 'PARTI', 'ANNULE', 'REFUSE'].includes(s.statut))
    .reduce((n, s) => n + s.nombre, 0);

  return (
    <>
      <EnTete
        titre="Pilotage"
        actions={
          <>
            <a
              className="bouton bouton-secondaire"
              href={`${process.env.NEXT_PUBLIC_API_URL}/admin/exports/dossiers.csv`}
            >
              Exporter les dossiers (CSV)
            </a>
            <a
              className="bouton bouton-secondaire"
              href={`${process.env.NEXT_PUBLIC_API_URL}/admin/exports/factures.csv`}
            >
              Factures (CSV)
            </a>
            <a
              className="bouton bouton-secondaire"
              href={`${process.env.NEXT_PUBLIC_API_URL}/admin/exports/paiements.csv`}
            >
              Paiements (CSV)
            </a>
          </>
        }
      />
      <div className="grille-stats">
        <div className="stat">
          <strong>{actifs}</strong>
          <span>dossiers en cours</span>
        </div>
        <div className="stat stat-attention">
          <strong>{d.dossiersSansConseiller}</strong>
          <span>à assigner</span>
        </div>
        <div className="stat">
          <strong>{formaterMontant(d.encaissements.moisCourant)}</strong>
          <span>encaissés ce mois-ci</span>
        </div>
        <div className="stat stat-attention">
          <strong>{d.facturesImpayees.nombre}</strong>
          <span>factures impayées ({formaterMontant(d.facturesImpayees.montantRestant)})</span>
        </div>
        <div className="stat">
          <strong>{d.documentsAValider}</strong>
          <span>documents à valider</span>
        </div>
        <div className="stat">
          <strong>{d.rendezVousAVenir}</strong>
          <span>rendez-vous à venir</span>
        </div>
      </div>

      <div className="grille">
        <Carte titre="Dossiers par statut" id="par-statut">
          <Barres
            lignes={d.dossiersParStatut.map((s) => ({
              libelle: LIBELLE_STATUT_DOSSIER[s.statut],
              valeur: s.nombre,
            }))}
          />
        </Carte>
        <Carte titre="Charge des conseillers" id="charge">
          {d.chargeConseillers.length === 0 ? (
            <Vide>Aucun conseiller actif.</Vide>
          ) : (
            <Barres
              lignes={d.chargeConseillers.map((c) => ({
                libelle: `${c.prenom} ${c.nom}`,
                valeur: c.dossiersActifs,
              }))}
              unite=" dossier(s)"
            />
          )}
          {d.dossiersSansConseiller > 0 && (
            <Alerte ton="info">
              {d.dossiersSansConseiller} dossier(s) sans conseiller.{' '}
              <Link href="/admin/dossiers">Les assigner</Link>
            </Alerte>
          )}
        </Carte>
        <Carte titre="Encaissements des 6 derniers mois" id="encaissements">
          <Barres
            lignes={d.encaissements.parMois.map((m) => ({
              libelle: MOIS.format(new Date(`${m.mois}-01T00:00:00Z`)),
              valeur: Number(m.montant),
              texte: formaterMontant(m.montant),
            }))}
          />
          {d.encaissements.parMode.length > 0 && (
            <p className="aide">
              Par mode :{' '}
              {d.encaissements.parMode
                .map((m) => `${LIBELLE_MODE_PAIEMENT[m.mode]} ${formaterMontant(m.montant)}`)
                .join(' · ')}
            </p>
          )}
        </Carte>
      </div>

      <Carte titre="Factures impayées les plus anciennes" id="impayees">
        {d.facturesImpayees.plusAnciennes.length === 0 ? (
          <Vide>Aucune facture impayée.</Vide>
        ) : (
          <Tableau
            legende="Factures impayées"
            entetes={['Facture', 'Étudiant', 'Émise le', 'Reste dû']}
          >
            {d.facturesImpayees.plusAnciennes.map((f) => (
              <tr key={f.id}>
                <td>
                  <Link href={`/conseiller/dossiers/${f.dossierId}`}>{f.numero}</Link>
                </td>
                <td>
                  {f.etudiant} <Badge ton={tonDossier('ATTENTE_ACOMPTE')}>{f.reference}</Badge>
                </td>
                <td>{formaterDate(f.dateEmission)}</td>
                <td className="num">{formaterMontant(f.resteDu)}</td>
              </tr>
            ))}
          </Tableau>
        )}
      </Carte>
    </>
  );
}
