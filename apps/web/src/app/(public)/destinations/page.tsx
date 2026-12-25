import type { Metadata } from 'next';
import Link from 'next/link';
import { SectionPublique } from '@/components/public/enveloppe';
import { DICTIONNAIRES } from '@/i18n/dictionnaires';
import { lireLangue } from '@/i18n/langue';
import { lireDestinations } from '@/lib/site-public';

export const metadata: Metadata = {
  title: 'Destinations — Campus Info',
  description: 'Les pays, universités et programmes où Campus Info accompagne les étudiants.',
  alternates: { canonical: '/destinations' },
};

export default async function Destinations() {
  const [langue, destinations] = await Promise.all([lireLangue(), lireDestinations()]);
  const t = DICTIONNAIRES[langue];
  return (
    <SectionPublique titre={t['destinations.titre']}>
      {destinations.length === 0 ? (
        <p>{t['destinations.aucune']}</p>
      ) : (
        <ul className="pub-cartes">
          {destinations.map((d) => (
            <li key={d.id} className="carte">
              <h3>{d.nom}</h3>
              <Link href={`/destinations/${d.code.toLowerCase()}`}>
                {t['destinations.voir']}
                <span className="sr-only"> : {d.nom}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionPublique>
  );
}
