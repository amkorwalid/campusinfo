import Link from 'next/link';
import type { ReactNode } from 'react';
import { DICTIONNAIRES, type Langue } from '@/i18n/dictionnaires';

interface Contact {
  telephone?: string;
  email?: string;
  adresse?: string;
  horaires?: string;
}

export function EnTetePublic({ langue }: { langue: Langue }) {
  const t = DICTIONNAIRES[langue];
  return (
    <header className="pub-entete">
      <a href="#contenu" className="lien-evitement">
        Aller au contenu
      </a>
      <Link href="/" className="marque">
        Campus <span>Info</span>
      </Link>
      <nav aria-label="Navigation du site" className="pub-nav">
        <Link href="/">{t['nav.accueil']}</Link>
        <Link href="/destinations">{t['nav.destinations']}</Link>
        <Link href="/#rappel">{t['nav.rappel']}</Link>
      </nav>
      <div className="pub-compte">
        <Link href="/connexion" className="bouton bouton-secondaire">
          {t['nav.connexion']}
        </Link>
        <Link href="/inscription" className="bouton">
          {t['nav.inscription']}
        </Link>
      </div>
    </header>
  );
}

export function PiedPublic({ langue, contact }: { langue: Langue; contact: Contact }) {
  const t = DICTIONNAIRES[langue];
  const a = (contact.telephone ?? '').replace(/[^+\d]/g, '');
  return (
    <footer className="pub-pied">
      <div className="pub-pied-grille">
        <div>
          <p className="marque">
            Campus <span>Info</span>
          </p>
          <p>{t['pied.slogan']}</p>
        </div>
        <div>
          <h2>{t['pied.contact']}</h2>
          <ul className="liste-nue">
            {contact.telephone && (
              <li>
                <a href={`tel:${a}`} dir="ltr">
                  {contact.telephone}
                </a>
              </li>
            )}
            {contact.email && (
              <li>
                <a href={`mailto:${contact.email}`} dir="ltr">
                  {contact.email}
                </a>
              </li>
            )}
            {contact.adresse && <li>{contact.adresse}</li>}
            {contact.horaires && <li>{contact.horaires}</li>}
          </ul>
        </div>
        <div>
          <h2>{t['pied.legal']}</h2>
          <ul className="liste-nue">
            <li>
              <Link href="/confidentialite">{t['pied.confidentialite']}</Link>
            </li>
          </ul>
        </div>
      </div>
      <p className="pub-droits">
        © {new Date().getFullYear()} Campus Info. {t['pied.droits']}
      </p>
    </footer>
  );
}

export function SectionPublique({
  id,
  titre,
  children,
  fond,
}: {
  id?: string;
  titre: string;
  children: ReactNode;
  fond?: boolean;
}) {
  return (
    <section
      id={id}
      className={fond ? 'pub-section pub-fond' : 'pub-section'}
      aria-labelledby={id ? `${id}-titre` : undefined}
    >
      <div className="pub-centre">
        <h2 id={id ? `${id}-titre` : undefined}>{titre}</h2>
        {children}
      </div>
    </section>
  );
}
