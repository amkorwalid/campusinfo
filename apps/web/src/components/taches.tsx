'use client';

import Link from 'next/link';
import { BoutonAction } from '@/components/action';
import { formaterDate } from '@/lib/libelles';
import type { Tache } from '@/lib/types';
import { Badge, Vide } from './ui';

export function ListeTaches({
  taches,
  recharger,
  avecDossier = true,
}: {
  taches: Tache[];
  recharger: () => void;
  avecDossier?: boolean;
}) {
  if (taches.length === 0) return <Vide>Aucune tâche.</Vide>;
  const aujourdhui = new Date().toISOString().slice(0, 10);
  return (
    <ul className="liste">
      {taches.map((t) => {
        const enRetard = !t.terminee && !!t.echeance && t.echeance.slice(0, 10) < aujourdhui;
        return (
          <li key={t.id} className="ligne-espacee">
            <span>
              <span style={t.terminee ? { textDecoration: 'line-through' } : undefined}>
                {t.titre}
              </span>
              {avecDossier && (
                <>
                  {' '}
                  — <Link href={`/conseiller/dossiers/${t.dossierId}`}>{t.dossier.reference}</Link>
                </>
              )}
              {t.echeance && <small className="aide"> · échéance {formaterDate(t.echeance)}</small>}{' '}
              {enRetard && <Badge ton="erreur">En retard</Badge>}
            </span>
            <span className="ligne">
              <BoutonAction
                chemin={`/taches/${t.id}`}
                methode="PATCH"
                corps={{ terminee: !t.terminee }}
                variante="secondaire"
                apres={recharger}
              >
                {t.terminee ? 'Rouvrir' : 'Terminer'}
              </BoutonAction>
              <BoutonAction
                chemin={`/taches/${t.id}`}
                methode="DELETE"
                variante="lien"
                apres={recharger}
                confirmation="Supprimer cette tâche ?"
              >
                Supprimer
              </BoutonAction>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
