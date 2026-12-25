import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { URL_SITE } from '@/lib/site-public';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITE),
  title: { default: 'Campus Info', template: '%s' },
  description: "Plateforme d'orientation et d'accompagnement des étudiants",
};

// Le français est la langue de l'application. Le site public applique la langue du visiteur sur sa propre
// racine (lang et dir) : lire le cookie ici rendrait toutes les pages dynamiques.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
