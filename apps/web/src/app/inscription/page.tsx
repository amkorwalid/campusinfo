import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireInscription } from './formulaire-inscription';

export const metadata: Metadata = { title: 'Créer un compte — Campus Info' };

export default function PageInscription() {
  return (
    <main className="conteneur">
      <h1>Créer un compte</h1>
      <p className="intro">Suivez votre projet d’études, de l’orientation jusqu’au départ.</p>
      <FormulaireInscription />
      <p>
        Déjà un compte ? <Link href="/connexion">Se connecter</Link>
      </p>
    </main>
  );
}
