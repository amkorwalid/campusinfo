import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SectionPublique } from '@/components/public/enveloppe';
import { DICTIONNAIRES } from '@/i18n/dictionnaires';
import { lireLangue } from '@/i18n/langue';
import { LIBELLE_TYPE_DOCUMENT } from '@/lib/libelles';
import {
  lireDestinations,
  lireDocumentsRequis,
  lireProgrammes,
  lireUniversites,
} from '@/lib/site-public';

type Props = { params: Promise<{ code: string }> };

const trouver = async (code: string) =>
  (await lireDestinations()).find((p) => p.code.toLowerCase() === code.toLowerCase());

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pays = await trouver((await params).code);
  if (!pays) return { title: 'Destination introuvable — Campus Info', robots: { index: false } };
  return {
    title: `Étudier en ${pays.nom} — Campus Info`,
    description: `Universités, programmes et documents à préparer pour étudier en ${pays.nom} avec Campus Info.`,
    alternates: { canonical: `/destinations/${pays.code.toLowerCase()}` },
  };
}

export default async function Destination({ params }: Props) {
  const pays = await trouver((await params).code);
  if (!pays) notFound();
  const [langue, universites, programmes, documents] = await Promise.all([
    lireLangue(),
    lireUniversites(pays.id),
    lireProgrammes(pays.id),
    lireDocumentsRequis(pays.id),
  ]);
  const t = DICTIONNAIRES[langue];

  return (
    <>
      <SectionPublique titre={`Étudier en ${pays.nom}`}>
        <p>
          <Link href="/destinations">{t['destination.retour']}</Link>
        </p>
      </SectionPublique>
      <SectionPublique id="universites" titre={t['destination.universites']} fond>
        {universites.length === 0 ? (
          <p>{t['destination.aucun']}</p>
        ) : (
          <ul className="pub-cartes">
            {universites.map((u) => (
              <li key={u.id} className="carte">
                <h3>{u.nom}</h3>
                <p>{u.ville}</p>
              </li>
            ))}
          </ul>
        )}
      </SectionPublique>
      <SectionPublique id="programmes" titre={t['destination.programmes']}>
        {programmes.length === 0 ? (
          <p>{t['destination.aucun']}</p>
        ) : (
          <ul className="liste">
            {programmes.map((p) => (
              <li key={p.id}>
                <strong>{p.intitule}</strong> ({p.niveau}) — {p.universite.nom},{' '}
                {p.universite.ville}
              </li>
            ))}
          </ul>
        )}
      </SectionPublique>
      <SectionPublique id="documents" titre={t['destination.documents']} fond>
        {documents.length === 0 ? (
          <p>{t['destination.aucun']}</p>
        ) : (
          <ul className="liste">
            {documents.map((d) => (
              <li key={d.id}>
                {LIBELLE_TYPE_DOCUMENT[d.type as keyof typeof LIBELLE_TYPE_DOCUMENT] ?? d.type}{' '}
                <small className="aide">
                  ({d.obligatoire ? t['destination.obligatoire'] : t['destination.facultatif']})
                </small>
              </li>
            ))}
          </ul>
        )}
      </SectionPublique>
    </>
  );
}
