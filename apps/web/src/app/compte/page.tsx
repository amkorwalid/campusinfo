import type { Metadata } from 'next';
import { MonCompte } from './mon-compte';

export const metadata: Metadata = { title: 'Mon compte — Campus Info' };

/** Destination provisoire après connexion. Les espaces de chaque rôle arrivent en phase 7. */
export default function PageCompte() {
  return (
    <main className="conteneur">
      <MonCompte />
    </main>
  );
}
