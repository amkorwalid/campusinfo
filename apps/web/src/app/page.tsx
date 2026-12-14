import Link from 'next/link';
import { lireSante } from '@/lib/sante';

// Page provisoire de la phase 0 : vérifie que web, api et leurs dépendances communiquent.
// Le site public et les espaces arrivent aux phases 7 et 8.
export const dynamic = 'force-dynamic';

const LIBELLES = {
  postgres: 'Base de données',
  redis: 'File de jobs',
  stockage: 'Stockage des documents',
} as const;

export default async function Accueil() {
  const sante = await lireSante(process.env.NEXT_PUBLIC_API_URL);

  return (
    <main className="conteneur">
      <h1>Campus Info</h1>
      <p className="intro">
        Plateforme d&apos;orientation étudiante — environnement de développement.
      </p>

      <nav aria-label="Compte" className="navigation">
        <Link href="/connexion">Se connecter</Link>
        <Link href="/inscription">Créer un compte</Link>
      </nav>

      <section aria-labelledby="titre-sante" className="carte">
        <h2 id="titre-sante">État des services</h2>
        {sante.statut === 'injoignable' ? (
          <p className="etat etat-erreur">
            API injoignable : lancer `pnpm dev` et `docker compose up -d`.
          </p>
        ) : (
          <ul>
            {Object.entries(LIBELLES).map(([cle, libelle]) => {
              const etat = sante.services[cle as keyof typeof LIBELLES];
              return (
                <li key={cle} className={`etat etat-${etat}`}>
                  {libelle} : {etat === 'ok' ? 'disponible' : 'indisponible'}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
