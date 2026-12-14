import { describe, expect, it } from 'vitest';
import { StatutDossier } from './enums.ts';
import { ciblesAutorisees, estEtatActif, estTransitionAutorisee } from './transitions-dossier.ts';

describe('transitions du dossier (diagramme d’états)', () => {
  it('suit le chemin nominal de PROSPECT à ARCHIVE', () => {
    const chemin: StatutDossier[] = [
      'PROSPECT',
      'BILAN_EN_COURS',
      'RECOMMANDATIONS_PROPOSEES',
      'ATTENTE_ACOMPTE',
      'DOCUMENTS_EN_COLLECTE',
      'CANDIDATURES_EN_COURS',
      'ATTENTE_REPONSES',
      'CHOIX_OFFRE',
      'VISA_EN_COURS',
      'PREPARATION_DEPART',
      'PARTI',
      'ARCHIVE',
    ];
    for (let i = 1; i < chemin.length; i++) {
      expect(estTransitionAutorisee(chemin[i - 1]!, chemin[i]!)).toBe(true);
    }
  });

  it('refuse les sauts d’étape', () => {
    expect(estTransitionAutorisee('PROSPECT', 'DOCUMENTS_EN_COLLECTE')).toBe(false);
    expect(estTransitionAutorisee('ATTENTE_ACOMPTE', 'CANDIDATURES_EN_COURS')).toBe(false);
    expect(estTransitionAutorisee('CHOIX_OFFRE', 'PARTI')).toBe(false);
  });

  it('permet SUSPENDU et ANNULE depuis tout état actif, et seulement depuis eux', () => {
    for (const statut of Object.values(StatutDossier)) {
      const actif = estEtatActif(statut);
      expect(estTransitionAutorisee(statut, 'SUSPENDU')).toBe(actif);
      expect(estTransitionAutorisee(statut, 'ANNULE')).toBe(actif || statut === 'SUSPENDU');
    }
  });

  it('ne permet rien après ARCHIVE', () => {
    expect(ciblesAutorisees('ARCHIVE')).toEqual([]);
  });

  it('autorise le recours après un refus de visa', () => {
    expect(estTransitionAutorisee('VISA_REFUSE', 'VISA_EN_COURS')).toBe(true);
  });
});
