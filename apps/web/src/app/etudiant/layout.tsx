import type { ReactNode } from 'react';
import { Coquille } from '@/components/coquille';

const LIENS = [
  { href: '/etudiant', libelle: 'Tableau de bord' },
  { href: '/etudiant/bilan', libelle: 'Bilan' },
  { href: '/etudiant/documents', libelle: 'Documents' },
  { href: '/etudiant/candidatures', libelle: 'Candidatures' },
  { href: '/etudiant/visa', libelle: 'Visa' },
  { href: '/etudiant/logement', libelle: 'Logement' },
  { href: '/etudiant/rendez-vous', libelle: 'Rendez-vous' },
  { href: '/etudiant/factures', libelle: 'Factures' },
  { href: '/etudiant/messages', libelle: 'Messages' },
];

export default function LayoutEtudiant({ children }: { children: ReactNode }) {
  return (
    <Coquille role="ETUDIANT" liens={LIENS}>
      {children}
    </Coquille>
  );
}
