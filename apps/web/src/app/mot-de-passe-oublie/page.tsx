import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireOubli } from './formulaire-oubli';

export const metadata: Metadata = { title: 'Mot de passe oublié — Campus Info' };

export default function PageMotDePasseOublie() {
  return (
    <main className="conteneur">
      <h1>Mot de passe oublié</h1>
      <p className="intro">Indiquez votre email : vous recevrez un lien valable 1 heure.</p>
      <FormulaireOubli />
      <p>
        <Link href="/connexion">Retour à la connexion</Link>
      </p>
    </main>
  );
}
