import type { ReactNode } from 'react';
import { Coquille } from '@/components/coquille';

const LIENS = [
  { href: '/admin', libelle: 'Pilotage' },
  { href: '/admin/dossiers', libelle: 'Dossiers' },
  { href: '/admin/utilisateurs', libelle: 'Utilisateurs' },
  { href: '/admin/catalogue', libelle: 'Catalogue' },
  { href: '/admin/tarifs', libelle: 'Tarifs et factures' },
  { href: '/admin/site', libelle: 'Site public' },
  { href: '/admin/audit', libelle: 'Journal d’audit' },
  { href: '/admin/jobs', libelle: 'Envois en échec' },
];

export default function LayoutAdmin({ children }: { children: ReactNode }) {
  return (
    <Coquille role="ADMINISTRATEUR" liens={LIENS}>
      {children}
    </Coquille>
  );
}
