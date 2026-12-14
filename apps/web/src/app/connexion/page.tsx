import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireConnexion } from './formulaire-connexion';

export const metadata: Metadata = { title: 'Connexion — Campus Info' };

export default function PageConnexion() {
  return (
    <main className="conteneur">
      <h1>Connexion</h1>
      <FormulaireConnexion />
      <p>
        <Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link> · Pas encore de compte ?{' '}
        <Link href="/inscription">Créer un compte</Link>
      </p>
    </main>
  );
}
