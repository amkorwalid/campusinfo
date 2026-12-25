'use client';

import { BoutonAction } from '@/components/action';
import { Alerte, Carte, Chargement, EnTete, Tableau, Vide } from '@/components/ui';
import { formaterDateHeure } from '@/lib/libelles';
import { useApi } from '@/lib/utiliser-api';

interface Job {
  file: string;
  id: string;
  nom: string;
  tentatives: number;
  raison: string;
  date: string | null;
}

const FILES: Record<string, string> = {
  emails: 'Emails',
  whatsapp: 'WhatsApp',
  recus: 'Reçus PDF',
  planifiees: 'Tâches planifiées',
};

export default function PageJobs() {
  const jobs = useApi<Job[]>('/admin/jobs-en-echec');
  return (
    <>
      <EnTete
        titre="Envois en échec"
        sousTitre="Emails, messages WhatsApp et reçus qui n’ont pas pu partir après plusieurs tentatives. Relancez-les une fois la cause réglée."
      />
      <Carte id="jobs">
        {jobs.chargement && <Chargement />}
        {jobs.erreur && <Alerte>{jobs.erreur}</Alerte>}
        {jobs.donnees?.length === 0 && <Vide>Aucun envoi en échec.</Vide>}
        {jobs.donnees && jobs.donnees.length > 0 && (
          <Tableau
            legende="Envois en échec"
            entetes={['File', 'Type', 'Tentatives', 'Raison', 'Date', 'Action']}
          >
            {jobs.donnees.map((j) => (
              <tr key={`${j.file}-${j.id}`}>
                <td>{FILES[j.file] ?? j.file}</td>
                <td>{j.nom}</td>
                <td>{j.tentatives}</td>
                <td>{j.raison}</td>
                <td>{formaterDateHeure(j.date)}</td>
                <td>
                  <BoutonAction
                    chemin={`/admin/jobs-en-echec/${j.file}/${j.id}/relance`}
                    variante="secondaire"
                    apres={jobs.recharger}
                  >
                    Relancer
                  </BoutonAction>
                </td>
              </tr>
            ))}
          </Tableau>
        )}
      </Carte>
    </>
  );
}
