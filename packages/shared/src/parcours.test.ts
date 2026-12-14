import { describe, expect, it } from 'vitest';
import { StatutCandidature, StatutDemande, StatutRendezVous, StatutVisa } from './enums.ts';
import {
  ciblesCandidature,
  estTransitionCandidatureAutorisee,
  estTransitionDemandeAutorisee,
  estTransitionRendezVousAutorisee,
  estTransitionVisaAutorisee,
} from './parcours.ts';

const tout = <T extends Record<string, string>>(e: T) => Object.values(e) as T[keyof T][];

const verifier = <S extends string>(
  statuts: S[],
  autorisee: (a: S, b: S) => boolean,
  attendues: string[],
) => {
  const attendu = new Set(attendues);
  for (const a of statuts) {
    for (const b of statuts) expect(autorisee(a, b), `${a} → ${b}`).toBe(attendu.has(`${a}>${b}`));
  }
};

describe('transitions de candidature', () => {
  it('n’autorise que les flèches prévues', () => {
    verifier(tout(StatutCandidature), estTransitionCandidatureAutorisee, [
      'EN_PREPARATION>SOUMISE',
      'EN_PREPARATION>RETIREE',
      'SOUMISE>ACCEPTEE',
      'SOUMISE>LISTE_ATTENTE',
      'SOUMISE>REFUSEE',
      'SOUMISE>RETIREE',
      'LISTE_ATTENTE>ACCEPTEE',
      'LISTE_ATTENTE>REFUSEE',
      'LISTE_ATTENTE>RETIREE',
      'ACCEPTEE>RETIREE',
    ]);
  });

  it('REFUSEE et RETIREE sont définitifs', () => {
    expect(ciblesCandidature('REFUSEE')).toEqual([]);
    expect(ciblesCandidature('RETIREE')).toEqual([]);
  });
});

describe('transitions de visa', () => {
  it('n’autorise que les flèches prévues', () => {
    verifier(tout(StatutVisa), estTransitionVisaAutorisee, [
      'EN_PREPARATION>DEPOSE',
      'DEPOSE>ACCORDE',
      'DEPOSE>REFUSE',
      'REFUSE>RECOURS',
      'RECOURS>ACCORDE',
      'RECOURS>REFUSE',
    ]);
  });
});

describe('transitions de demande (logement, accueil)', () => {
  it('n’autorise que les flèches prévues', () => {
    verifier(tout(StatutDemande), estTransitionDemandeAutorisee, [
      'DEMANDEE>EN_COURS',
      'DEMANDEE>CONFIRMEE',
      'DEMANDEE>ANNULEE',
      'EN_COURS>CONFIRMEE',
      'EN_COURS>ANNULEE',
      'CONFIRMEE>ANNULEE',
    ]);
  });
});

describe('transitions de rendez-vous', () => {
  it('n’autorise que les flèches prévues', () => {
    verifier(tout(StatutRendezVous), estTransitionRendezVousAutorisee, [
      'DEMANDE>CONFIRME',
      'DEMANDE>ANNULE',
      'CONFIRME>HONORE',
      'CONFIRME>ABSENT',
      'CONFIRME>ANNULE',
    ]);
  });
});
