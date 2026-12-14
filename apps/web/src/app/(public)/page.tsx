import type { Metadata } from 'next';
import Link from 'next/link';
import { SectionPublique } from '@/components/public/enveloppe';
import { FormulaireRappel } from '@/components/public/formulaire-rappel';
import { DICTIONNAIRES, LANGUE_PAR_DEFAUT } from '@/i18n/dictionnaires';
import { lireLangue } from '@/i18n/langue';
import {
  lireContenu,
  lireDestinations,
  lireEtapes,
  lireTemoignages,
  URL_SITE,
} from '@/lib/site-public';

export async function generateMetadata(): Promise<Metadata> {
  const contenu = await lireContenu();
  return {
    title: 'Campus Info — étudier à l’étranger, accompagné pas à pas',
    description: contenu['accueil.sousTitre'],
    alternates: { canonical: '/' },
    openGraph: {
      title: contenu['accueil.titre'],
      description: contenu['accueil.sousTitre'],
      url: URL_SITE,
      siteName: 'Campus Info',
      type: 'website',
      locale: 'fr_MA',
    },
  };
}

export default async function Accueil() {
  const [langue, contenu, destinations, temoignages] = await Promise.all([
    lireLangue(),
    lireContenu(),
    lireDestinations(),
    lireTemoignages(),
  ]);
  const t = DICTIONNAIRES[langue];
  // Le contenu édité par l'administrateur est en français ; les autres langues affichent les textes fixes.
  const francais = langue === LANGUE_PAR_DEFAUT;
  const etapes = lireEtapes(contenu['accueil.etapes']);
  const chiffres = (
    [
      ['chiffres.accompagnes', contenu['chiffres.accompagnes']],
      ['chiffres.visas', contenu['chiffres.visas']],
      ['chiffres.universites', contenu['chiffres.universites']],
    ] as const
  ).filter(([, valeur]) => valeur?.trim());

  const donneesStructurees = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: 'Campus Info',
    url: URL_SITE,
    description: contenu['accueil.sousTitre'],
    ...(contenu['contact.telephone'] ? { telephone: contenu['contact.telephone'] } : {}),
    ...(contenu['contact.email'] ? { email: contenu['contact.email'] } : {}),
    ...(contenu['contact.adresse'] ? { address: contenu['contact.adresse'] } : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(donneesStructurees).replace(/</g, '\\u003c'),
        }}
      />
      <section className="pub-hero" aria-labelledby="hero-titre">
        <div className="pub-centre">
          <h1 id="hero-titre">{francais ? contenu['accueil.titre'] : t['hero.titre']}</h1>
          <p className="pub-hero-texte">
            {francais ? contenu['accueil.sousTitre'] : t['hero.sousTitre']}
          </p>
          <div className="ligne">
            <Link href="#rappel" className="bouton pub-bouton-orange">
              {t['hero.cta']}
            </Link>
            <Link href="/inscription" className="bouton bouton-secondaire">
              {t['hero.cta2']}
            </Link>
          </div>
        </div>
      </section>

      {chiffres.length > 0 && (
        <section className="pub-chiffres" aria-label="Chiffres clés">
          <div className="pub-centre pub-chiffres-grille">
            {chiffres.map(([cle, valeur]) => (
              <p key={cle}>
                <strong>{valeur}</strong>
                <span>{t[cle]}</span>
              </p>
            ))}
          </div>
        </section>
      )}

      {etapes.length > 0 && (
        <SectionPublique id="etapes" titre={t['etapes.titre']}>
          <ol className="pub-etapes">
            {etapes.map((e, i) => (
              <li key={e.titre}>
                <span className="pub-etape-num" aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{e.titre}</h3>
                <p>{e.description}</p>
              </li>
            ))}
          </ol>
        </SectionPublique>
      )}

      <SectionPublique id="destinations" titre={t['destinations.titre']} fond>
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

      {temoignages.length > 0 && (
        <SectionPublique id="temoignages" titre={t['temoignages.titre']}>
          <ul className="pub-cartes">
            {temoignages.map((x) => (
              <li key={x.id} className="carte">
                <blockquote>
                  <p>{x.texte}</p>
                  <footer>
                    — {x.nom}
                    {x.destination ? `, ${x.destination}` : ''}
                  </footer>
                </blockquote>
              </li>
            ))}
          </ul>
        </SectionPublique>
      )}

      <SectionPublique id="rappel" titre={t['rappel.titre']} fond>
        <div className="pub-rappel">
          <p>{t['rappel.intro']}</p>
          <div className="carte">
            <FormulaireRappel textes={t} />
          </div>
        </div>
      </SectionPublique>
    </>
  );
}
