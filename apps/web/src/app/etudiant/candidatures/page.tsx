'use client';

import { AvecDossier } from '@/components/avec-dossier';
import { BoutonAction } from '@/components/action';
import { Badge, Carte, EnTete, Vide } from '@/components/ui';
import { formaterDate, LIBELLE_STATUT_CANDIDATURE } from '@/lib/libelles';

export default function PageCandidatures() {
  return (
    <>
      <EnTete
        titre="Mes candidatures"
        sousTitre="Votre conseiller prépare et dépose vos candidatures."
      />
      <AvecDossier>
        {(d, recharger) => (
          <Carte titre="Candidatures" id="liste">
            {d.candidatures.length === 0 ? (
              <Vide>Aucune candidature pour le moment.</Vide>
            ) : (
              <ul className="liste">
                {d.candidatures.map((c) => (
                  <li key={c.id}>
                    <div className="ligne-espacee">
                      <span>
                        <strong>{c.programme.intitule}</strong> ({c.programme.niveau})
                        <br />
                        {c.programme.universite.nom}, {c.programme.universite.ville} —{' '}
                        {c.programme.universite.pays.nom}
                      </span>
                      <span>
                        <Badge
                          ton={
                            c.statut === 'ACCEPTEE'
                              ? 'succes'
                              : c.statut === 'REFUSEE'
                                ? 'erreur'
                                : 'info'
                          }
                        >
                          {LIBELLE_STATUT_CANDIDATURE[c.statut]}
                        </Badge>
                        {c.offreChoisie && <Badge ton="succes">Offre choisie</Badge>}
                      </span>
                    </div>
                    {c.dateSoumission && (
                      <small className="aide">Déposée le {formaterDate(c.dateSoumission)}. </small>
                    )}
                    {c.dateReponse && (
                      <small className="aide">
                        Réponse reçue le {formaterDate(c.dateReponse)}.
                      </small>
                    )}
                    {d.statut === 'CHOIX_OFFRE' && c.statut === 'ACCEPTEE' && !c.offreChoisie && (
                      <p>
                        <BoutonAction
                          chemin={`/dossiers/${d.id}/offre`}
                          corps={{ candidatureId: c.id }}
                          apres={recharger}
                          confirmation="Choisir cette offre ? Les autres candidatures seront clôturées."
                        >
                          Choisir cette offre
                        </BoutonAction>
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Carte>
        )}
      </AvecDossier>
    </>
  );
}
