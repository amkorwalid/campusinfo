import type { ReactNode } from 'react';
import { Coquille } from '@/components/coquille';

const LIENS = [
  { href: '/conseiller', libelle: 'Mes dossiers' },
  { href: '/conseiller/rendez-vous', libelle: 'Rendez-vous' },
  { href: '/conseiller/taches', libelle: 'Tâches' },
];

export default function LayoutConseiller({ children }: { children: ReactNode }) {
  return (
    <Coquille role="CONSEILLER" liens={LIENS}>
      {children}
    </Coquille>
  );
}
