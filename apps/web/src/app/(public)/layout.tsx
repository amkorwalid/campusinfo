import type { ReactNode } from 'react';
import { EnTetePublic, PiedPublic } from '@/components/public/enveloppe';
import { DIRECTION } from '@/i18n/dictionnaires';
import { lireLangue } from '@/i18n/langue';
import { lireContenu } from '@/lib/site-public';
import './public.css';

export default async function LayoutPublic({ children }: { children: ReactNode }) {
  const [langue, contenu] = await Promise.all([lireLangue(), lireContenu()]);
  return (
    // lang et dir sur la racine du site public : l'arabe se lit de droite à gauche.
    <div lang={langue} dir={DIRECTION[langue]}>
      <EnTetePublic langue={langue} />
      <main id="contenu" tabIndex={-1} className="pub-principal">
        {children}
      </main>
      <PiedPublic
        langue={langue}
        contact={{
          telephone: contenu['contact.telephone'],
          email: contenu['contact.email'],
          adresse: contenu['contact.adresse'],
          horaires: contenu['contact.horaires'],
        }}
      />
    </div>
  );
}
