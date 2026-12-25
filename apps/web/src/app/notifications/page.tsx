'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BoutonAction } from '@/components/action';
import { Alerte, Badge, Carte, Chargement, EnTete, Vide } from '@/components/ui';
import { ACCUEIL } from '@/lib/session';
import { appelerApi } from '@/lib/api';
import { formaterDateHeure } from '@/lib/libelles';
import type { Notification } from '@/lib/types';
import { useApi } from '@/lib/utiliser-api';

export default function PageNotifications() {
  const router = useRouter();
  const notifs = useApi<Notification[]>('/notifications');
  const [accueil, setAccueil] = useState('/');

  useEffect(() => {
    appelerApi<{ role: keyof typeof ACCUEIL }>('/auth/moi').then((r) => {
      if (r.ok) setAccueil(ACCUEIL[r.donnees.role]);
      else if (r.statut === 401) router.replace('/connexion');
    });
  }, [router]);

  return (
    <main className="contenu">
      <EnTete
        titre="Notifications"
        actions={
          <>
            <a className="bouton bouton-secondaire" href={accueil}>
              Retour
            </a>
            <BoutonAction
              chemin="/notifications/lues"
              variante="secondaire"
              apres={notifs.recharger}
            >
              Tout marquer comme lu
            </BoutonAction>
          </>
        }
      />
      <Carte id="notifications">
        {notifs.chargement && <Chargement />}
        {notifs.erreur && <Alerte>{notifs.erreur}</Alerte>}
        {notifs.donnees?.length === 0 && <Vide>Aucune notification.</Vide>}
        <ul className="liste">
          {notifs.donnees?.map((n) => (
            <li key={n.id} className="ligne-espacee">
              <span>
                {!n.lue && <Badge ton="attention">Nouveau</Badge>} {n.message}
                <br />
                <small className="aide">{formaterDateHeure(n.dateCreation)}</small>
              </span>
              {!n.lue && (
                <BoutonAction
                  chemin={`/notifications/${n.id}/lue`}
                  variante="lien"
                  apres={notifs.recharger}
                >
                  Marquer comme lue
                </BoutonAction>
              )}
            </li>
          ))}
        </ul>
      </Carte>
    </main>
  );
}
