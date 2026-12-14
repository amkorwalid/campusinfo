'use client';

import { useEffect, useRef } from 'react';
import { agir } from '@/lib/utiliser-api';
import { formaterDateHeure } from '@/lib/libelles';
import type { Message } from '@/lib/types';
import { useMoi } from '@/lib/session';
import { useApi } from '@/lib/utiliser-api';
import { FormulaireAction } from './action';
import { Alerte, Chargement, Vide, ZoneTexte } from './ui';

/** Fil de messages d'un dossier. Marque comme lus les messages de l'autre partie à l'ouverture. */
export function Messagerie({ dossierId }: { dossierId: string }) {
  const moi = useMoi();
  const messages = useApi<Message[]>(`/dossiers/${dossierId}/messages`);
  const fin = useRef<HTMLDivElement>(null);
  const nonLus = messages.donnees?.some((m) => !m.lu && m.auteur.id !== moi.id) ?? false;

  useEffect(() => {
    if (nonLus) void agir(`/dossiers/${dossierId}/messages/lus`, 'POST');
  }, [nonLus, dossierId]);
  useEffect(() => {
    fin.current?.scrollIntoView({ block: 'end' });
  }, [messages.donnees?.length]);

  if (messages.chargement) return <Chargement />;
  if (messages.erreur) return <Alerte>{messages.erreur}</Alerte>;
  const liste = messages.donnees ?? [];

  return (
    <>
      <div className="fil" role="log" aria-label="Messages du dossier" tabIndex={0}>
        {liste.length === 0 && <Vide>Aucun message. Écrivez le premier.</Vide>}
        {liste.map((m) => (
          <div key={m.id} className={m.auteur.id === moi.id ? 'bulle moi' : 'bulle'}>
            {m.contenu}
            <small>
              {m.auteur.id === moi.id ? 'Vous' : `${m.auteur.prenom} ${m.auteur.nom}`} ·{' '}
              {formaterDateHeure(m.dateEnvoi)}
            </small>
          </div>
        ))}
        <div ref={fin} />
      </div>
      <FormulaireAction
        chemin={`/dossiers/${dossierId}/messages`}
        envoi="Envoyer"
        construire={(f) => ({ contenu: String(f.get('contenu') ?? '').trim() })}
        libelles={{ contenu: 'Message' }}
        apres={messages.recharger}
      >
        <ZoneTexte name="contenu" libelle="Votre message" rows={3} maxLength={5000} required />
      </FormulaireAction>
    </>
  );
}
