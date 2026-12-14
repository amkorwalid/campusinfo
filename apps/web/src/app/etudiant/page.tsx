'use client';

import Link from 'next/link';
import { Parcours, PROCHAINE_ACTION } from '@/components/parcours';
import { Alerte, Badge, Carte, Chargement, EnTete, LienBouton, Vide } from '@/components/ui';
import {
  formaterDate,
  formaterDateHeure,
  LIBELLE_STATUT_DOSSIER,
  tonDossier,
} from '@/lib/libelles';
import type { DossierEtudiant, Notification, RendezVous } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

export default function TableauDeBord() {
  const dossier = useApi<DossierEtudiant>('/moi/dossier');
  const notifications = useApi<Notification[]>('/notifications');
  const rdv = useApi<RendezVous[]>('/rendez-vous');

  if (dossier.chargement) return <Chargement />;
  if (dossier.erreur) return <Alerte>{dossier.erreur}</Alerte>;
  const d = dossier.donnees;
  if (!d) return <Alerte>Aucun dossier n’est ouvert pour votre compte. Contactez l’agence.</Alerte>;

  const action = PROCHAINE_ACTION[d.statut];
  const prochains = (rdv.donnees ?? []).filter(
    (r) => ['DEMANDE', 'CONFIRME'].includes(r.statut) && new Date(r.dateHeure) > new Date(),
  );

  return (
    <>
      <EnTete
        titre="Mon tableau de bord"
        sousTitre={
          <>
            Dossier {d.reference} ·{' '}
            <Badge ton={tonDossier(d.statut)}>{LIBELLE_STATUT_DOSSIER[d.statut]}</Badge>
          </>
        }
      />
      <div className="pile">
        <Carte titre="Mon parcours" id="parcours">
          <Parcours statut={d.statut} />
          {action && (
            <p className="ligne-espacee">
              <span>{action.texte}</span>
              <LienBouton href={action.href}>{action.libelle}</LienBouton>
            </p>
          )}
          {['SUSPENDU', 'ANNULE', 'REFUSE', 'VISA_REFUSE'].includes(d.statut) && (
            <Alerte ton="info">
              Votre dossier est « {LIBELLE_STATUT_DOSSIER[d.statut].toLowerCase()} ». Écrivez à
              votre conseiller pour connaître la suite.
            </Alerte>
          )}
        </Carte>

        <div className="grille">
          <Carte titre="Mon conseiller" id="conseiller">
            {d.conseiller ? (
              <p>
                {d.conseiller.prenom} {d.conseiller.nom}
                <br />
                <Link href="/etudiant/messages">Lui écrire</Link>
              </p>
            ) : (
              <Vide>Un conseiller vous sera assigné après votre bilan.</Vide>
            )}
          </Carte>

          <Carte
            titre="Prochains rendez-vous"
            id="rdv"
            actions={<Link href="/etudiant/rendez-vous">Gérer</Link>}
          >
            {prochains.length === 0 ? (
              <Vide>Aucun rendez-vous prévu.</Vide>
            ) : (
              <ul className="liste">
                {prochains.slice(0, 3).map((r) => (
                  <li key={r.id}>{formaterDateHeure(r.dateHeure)}</li>
                ))}
              </ul>
            )}
          </Carte>

          <Carte
            titre="Candidatures"
            id="candidatures"
            actions={<Link href="/etudiant/candidatures">Détail</Link>}
          >
            {d.candidatures.length === 0 ? (
              <Vide>Aucune candidature pour le moment.</Vide>
            ) : (
              <ul className="liste">
                {d.candidatures.slice(0, 4).map((c) => (
                  <li key={c.id}>{c.programme.universite.nom}</li>
                ))}
              </ul>
            )}
          </Carte>
        </div>

        <Carte
          titre="Dernières notifications"
          id="notifs"
          actions={<Link href="/notifications">Tout voir</Link>}
        >
          {(notifications.donnees ?? []).length === 0 ? (
            <Vide>Rien de nouveau.</Vide>
          ) : (
            <ul className="liste">
              {(notifications.donnees ?? []).slice(0, 5).map((n) => (
                <li key={n.id}>
                  {!n.lue && <Badge ton="attention">Nouveau</Badge>} {n.message}
                  <br />
                  <small className="aide">{formaterDate(n.dateCreation)}</small>
                </li>
              ))}
            </ul>
          )}
        </Carte>
      </div>
    </>
  );
}
