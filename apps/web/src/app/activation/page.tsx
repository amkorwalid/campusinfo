import type { Metadata } from 'next';
import { Activation } from './activation';

export const metadata: Metadata = { title: 'Activer mon compte — Campus Info' };

export default function PageActivation() {
  return (
    <main className="conteneur">
      <h1>Activer mon compte</h1>
      <Activation />
    </main>
  );
}
