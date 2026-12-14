'use client';

import { AvecDossier } from '@/components/avec-dossier';
import { Messagerie } from '@/components/messagerie';
import { Carte, EnTete } from '@/components/ui';

export default function PageMessages() {
  return (
    <>
      <EnTete
        titre="Messages"
        sousTitre="Échangez avec votre conseiller. Il est prévenu à chaque message."
      />
      <AvecDossier>
        {(d) => (
          <Carte id="messagerie">
            <Messagerie dossierId={d.id} />
          </Carte>
        )}
      </AvecDossier>
    </>
  );
}
