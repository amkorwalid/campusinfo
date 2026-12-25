import {
  CanalRendezVous,
  ModePaiement,
  StatutCandidature,
  StatutDemande,
  StatutDocument,
  StatutDossier,
  StatutFacture,
  StatutRendezVous,
  StatutVisa,
  TypeDocument,
  TypeFacture,
} from '@campusinfo/shared';
import { describe, expect, it } from 'vitest';
import {
  formaterMontant,
  LIBELLE_CANAL,
  LIBELLE_MODE_PAIEMENT,
  LIBELLE_STATUT_CANDIDATURE,
  LIBELLE_STATUT_DEMANDE,
  LIBELLE_STATUT_DOCUMENT,
  LIBELLE_STATUT_DOSSIER,
  LIBELLE_STATUT_FACTURE,
  LIBELLE_STATUT_RENDEZ_VOUS,
  LIBELLE_STATUT_VISA,
  LIBELLE_TYPE_DOCUMENT,
  LIBELLE_TYPE_FACTURE,
} from './libelles';

describe('libellés', () => {
  it('couvrent chaque valeur des énumérations de l’API', () => {
    const paires: [object, object][] = [
      [StatutDossier, LIBELLE_STATUT_DOSSIER],
      [StatutDocument, LIBELLE_STATUT_DOCUMENT],
      [TypeDocument, LIBELLE_TYPE_DOCUMENT],
      [StatutCandidature, LIBELLE_STATUT_CANDIDATURE],
      [StatutVisa, LIBELLE_STATUT_VISA],
      [StatutDemande, LIBELLE_STATUT_DEMANDE],
      [StatutFacture, LIBELLE_STATUT_FACTURE],
      [TypeFacture, LIBELLE_TYPE_FACTURE],
      [ModePaiement, LIBELLE_MODE_PAIEMENT],
      [StatutRendezVous, LIBELLE_STATUT_RENDEZ_VOUS],
      [CanalRendezVous, LIBELLE_CANAL],
    ];
    for (const [enumeration, libelles] of paires) {
      expect(Object.keys(libelles).sort()).toEqual(Object.values(enumeration).sort());
      expect(Object.values(libelles).every((l) => l.length > 0)).toBe(true);
    }
  });

  it('formate un montant en dirhams', () => {
    expect(formaterMontant('1500.5')).toMatch(/^1[\s\u202f\u00a0]500,50 MAD$/u);
  });
});
