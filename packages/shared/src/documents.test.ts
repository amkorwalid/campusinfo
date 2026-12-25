import { describe, expect, it } from 'vitest';
import { StatutDocument } from './enums.ts';
import { estTransitionDocumentAutorisee, STATUTS_ENVOI_POSSIBLE } from './documents.ts';

describe('transitions d’un document (diagramme d’états)', () => {
  const autorisees = new Set([
    'EN_ATTENTE>SOUMIS',
    'SOUMIS>VALIDE',
    'SOUMIS>REJETE',
    'REJETE>SOUMIS',
    'VALIDE>EXPIRE',
    'VALIDE>EN_ATTENTE',
    'EXPIRE>SOUMIS',
  ]);

  it('n’autorise que les flèches du diagramme', () => {
    for (const a of Object.values(StatutDocument)) {
      for (const b of Object.values(StatutDocument)) {
        expect(estTransitionDocumentAutorisee(a, b), `${a} → ${b}`).toBe(
          autorisees.has(`${a}>${b}`),
        );
      }
    }
  });

  it('l’envoi d’un fichier mène à SOUMIS : possible depuis les statuts qui y conduisent', () => {
    for (const statut of Object.values(StatutDocument)) {
      expect(STATUTS_ENVOI_POSSIBLE.includes(statut)).toBe(
        estTransitionDocumentAutorisee(statut, 'SOUMIS'),
      );
    }
  });
});
