'use client';

import type { Role } from '@campusinfo/shared';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { appelerApi } from '@/lib/api';
import { Session, useMoi } from '@/lib/session';
import { useApi } from '@/lib/utiliser-api';

export interface LienNav {
  href: string;
  libelle: string;
}

const ROLES: Record<Role, string> = {
  ETUDIANT: 'Étudiant',
  CONSEILLER: 'Conseiller',
  ADMINISTRATEUR: 'Administrateur',
};

function Cloche() {
  const etat = useApi<{ id: string }[]>('/notifications?nonLues=true');
  const n = etat.donnees?.length ?? 0;
  return (
    <Link
      href="/notifications"
      className="cloche"
      aria-label={`Notifications${n ? `, ${n} non lue${n > 1 ? 's' : ''}` : ''}`}
    >
      <span aria-hidden="true">🔔</span>
      {n > 0 && <span className="cloche-nb">{n > 99 ? '99+' : n}</span>}
    </Link>
  );
}

function Interieur({ liens, children }: { liens: LienNav[]; children: ReactNode }) {
  const moi = useMoi();
  const chemin = usePathname();
  const router = useRouter();
  // Le menu mobile est ouvert « pour » une page : naviguer ailleurs le referme sans effet de bord.
  const [ouvertPour, setOuvertPour] = useState<string | null>(null);
  const ouvert = ouvertPour === chemin;

  const deconnecter = async () => {
    await appelerApi('/auth/deconnexion', { methode: 'POST' });
    router.push('/connexion');
  };
  const actif = (href: string) =>
    href === liens[0]?.href ? chemin === href : chemin === href || chemin.startsWith(`${href}/`);

  return (
    <div className="coquille">
      <a href="#contenu" className="lien-evitement">
        Aller au contenu
      </a>
      <header className="barre">
        <Link href="/" className="marque">
          Campus <span>Info</span>
        </Link>
        <button
          type="button"
          className="bouton bouton-secondaire menu-bouton"
          aria-expanded={ouvert}
          aria-controls="navigation-principale"
          onClick={() => setOuvertPour(ouvert ? null : chemin)}
        >
          Menu
        </button>
        <nav
          id="navigation-principale"
          aria-label="Navigation principale"
          className={ouvert ? 'nav ouvert' : 'nav'}
        >
          <ul>
            {liens.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={actif(l.href) ? 'page' : undefined}>
                  {l.libelle}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="barre-utilisateur">
          <Cloche />
          <Link href="/compte" className="utilisateur">
            <span>
              {moi.prenom} {moi.nom}
            </span>
            <small>{ROLES[moi.role]}</small>
          </Link>
          <button type="button" className="bouton bouton-secondaire" onClick={deconnecter}>
            Déconnexion
          </button>
        </div>
      </header>
      <main id="contenu" className="contenu" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}

const ADMIS: Record<Role, Role[]> = {
  ETUDIANT: ['ETUDIANT'],
  CONSEILLER: ['CONSEILLER', 'ADMINISTRATEUR'],
  ADMINISTRATEUR: ['ADMINISTRATEUR'],
};

/** Coque d'un espace : protège l'accès, affiche la navigation du rôle, les notifications et la déconnexion. */
export function Coquille({
  role,
  liens,
  children,
}: {
  role: Role;
  liens: LienNav[];
  children: ReactNode;
}) {
  return (
    <Session acceptes={ADMIS[role]}>
      <Interieur liens={liens}>{children}</Interieur>
    </Session>
  );
}
