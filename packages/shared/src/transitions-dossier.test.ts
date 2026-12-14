import { describe, expect, it } from 'vitest';
import { StatutDossier } from './enums.ts';
import {
  ciblesAutorisees,
  ETATS_ACTIFS,
  estEtatActif,
  estTransitionAutorisee,
} from './transitions-dossier.ts';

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

describe('table complète des transitions (diagramme d’états 10)', () => {
  // Une ligne par flèche du diagramme, hors SUSPENDU et ANNULE depuis un état actif.
  const FLECHES: [StatutDossier, StatutDossier][] = [
    ['PROSPECT', 'BILAN_EN_COURS'],
    ['BILAN_EN_COURS', 'RECOMMANDATIONS_PROPOSEES'],
    ['RECOMMANDATIONS_PROPOSEES', 'BILAN_EN_COURS'],
    ['RECOMMANDATIONS_PROPOSEES', 'ATTENTE_ACOMPTE'],
    ['ATTENTE_ACOMPTE', 'DOCUMENTS_EN_COLLECTE'],
    ['DOCUMENTS_EN_COLLECTE', 'CANDIDATURES_EN_COURS'],
    ['CANDIDATURES_EN_COURS', 'ATTENTE_REPONSES'],
    ['ATTENTE_REPONSES', 'CHOIX_OFFRE'],
    ['ATTENTE_REPONSES', 'REFUSE'],
    ['CHOIX_OFFRE', 'VISA_EN_COURS'],
    ['VISA_EN_COURS', 'PREPARATION_DEPART'],
    ['VISA_EN_COURS', 'VISA_REFUSE'],
    ['VISA_REFUSE', 'VISA_EN_COURS'],
    ['PREPARATION_DEPART', 'PARTI'],
    ['SUSPENDU', 'ANNULE'],
    ['REFUSE', 'ARCHIVE'],
    ['VISA_REFUSE', 'ARCHIVE'],
    ['PARTI', 'ARCHIVE'],
    ['ANNULE', 'ARCHIVE'],
  ];

  it('n’autorise que les flèches du diagramme, SUSPENDU et ANNULE depuis les états actifs, et le retour de SUSPENDU', () => {
    const attendues = new Set(FLECHES.map(([a, b]) => `${a}>${b}`));
    for (const actif of ETATS_ACTIFS) {
      attendues.add(`${actif}>SUSPENDU`);
      attendues.add(`${actif}>ANNULE`);
      attendues.add(`SUSPENDU>${actif}`); // retour à l'état d'origine (vérifié par le service)
    }
    const statuts = Object.values(StatutDossier);
    for (const a of statuts) {
      for (const b of statuts) {
        expect(estTransitionAutorisee(a, b), `${a} → ${b}`).toBe(attendues.has(`${a}>${b}`));
      }
    }
  });
});
