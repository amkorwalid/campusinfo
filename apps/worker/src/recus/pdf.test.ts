import type { DonneesRecu } from '@campusinfo/db';
import { describe, expect, it, vi } from 'vitest';
import { traiterRecu } from './generer-recu.ts';
import { genererRecuPdf } from './pdf.ts';

const donnees: DonneesRecu = {
  paiementId: 'p1',
  dossierId: 'd1',
  referenceDossier: 'CI-2026-0001',
  numeroFacture: 'FAC-2026-0001',
  montant: '1000.00',
  devise: 'MAD',
  mode: 'VIREMENT',
  referenceVirement: 'VIR-42',
  dateReception: new Date('2027-01-05'),
  totalFacture: '3000.00',
  totalPaye: '1000.00',
  resteDu: '2000.00',
  lignes: [{ libelle: 'Frais de dossier (acompte)', quantite: 1, prixUnitaire: '3000.00' }],
  etudiant: { prenom: 'Salma', nom: 'Éléonore', email: 'salma@example.test' },
};

describe('genererRecuPdf', () => {
  it('produit un PDF valide qui contient les montants et la référence', () => {
    const pdf = genererRecuPdf(donnees);
    const texte = pdf.toString('latin1');
    expect(texte.startsWith('%PDF-1.4')).toBe(true);
    expect(texte.trimEnd().endsWith('%%EOF')).toBe(true);
    for (const attendu of [
      'FAC-2026-0001',
      'CI-2026-0001',
      'Montant reçu : 1000.00 MAD',
      'Reste dû : 2000.00 MAD',
      'VIR-42',
    ]) {
      expect(texte).toContain(attendu);
    }
    // startxref pointe bien sur la table xref
    const debut = Number(texte.match(/startxref\n(\d+)/)![1]);
    expect(pdf.subarray(debut, debut + 4).toString('latin1')).toBe('xref');
  });

  it('échappe les parenthèses et antislashs', () => {
    const pdf = genererRecuPdf({
      ...donnees,
      lignes: [{ libelle: 'A (B) \\ C', quantite: 1, prixUnitaire: '1.00' }],
    });
    expect(pdf.toString('latin1')).toContain('A \\(B\\) \\\\ C');
  });
});

describe('traiterRecu', () => {
  const dependances = () => ({
    charger: vi.fn().mockResolvedValue(donnees),
    deposer: vi.fn().mockResolvedValue(undefined),
    enregistrerCle: vi.fn().mockResolvedValue(undefined),
    envoyer: vi.fn().mockResolvedValue(undefined),
  });

  it('dépose le PDF sous une clé interne, l’enregistre puis l’envoie à l’étudiant', async () => {
    const dep = dependances();
    const { cle } = await traiterRecu(dep, 'p1');
    expect(cle).toBe('dossiers/d1/recus/p1.pdf');
    expect(dep.deposer).toHaveBeenCalledWith(cle, expect.any(Buffer));
    expect(dep.enregistrerCle).toHaveBeenCalledWith('p1', cle);
    const email = dep.envoyer.mock.calls[0]![0];
    expect(email).toMatchObject({
      destinataire: 'salma@example.test',
      nomFichier: 'recu-FAC-2026-0001.pdf',
    });
    expect(email.pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('échoue (pour être retenté) si le paiement n’existe pas ou si le stockage refuse', async () => {
    const absent = dependances();
    absent.charger.mockResolvedValue(null);
    await expect(traiterRecu(absent, 'x')).rejects.toThrow('Paiement introuvable');
    const hs = dependances();
    hs.deposer.mockRejectedValue(new Error('stockage indisponible'));
    await expect(traiterRecu(hs, 'p1')).rejects.toThrow('stockage');
    expect(hs.envoyer).not.toHaveBeenCalled();
  });
});
