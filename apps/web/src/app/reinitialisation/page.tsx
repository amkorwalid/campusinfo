import type { Metadata } from 'next';
import { FormulaireReinitialisation } from './formulaire-reinitialisation';

export const metadata: Metadata = { title: 'Choisir un mot de passe — Campus Info' };

/** Sert au mot de passe oublié et à l'invitation d'un membre de l'équipe (#…&invitation=1). */
export default function PageReinitialisation() {
  return (
    <main className="conteneur">
      <FormulaireReinitialisation />
    </main>
  );
}
