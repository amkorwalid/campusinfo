import type { Relance } from '@campusinfo/db';
import { describe, expect, it, vi } from 'vitest';
import { envoyerRelances } from './relances.ts';

const relance: Relance = {
  utilisateurId: 'u1',
  type: 'DOCUMENT',
  message: 'Il manque des documents.',
  sujet: 'Documents',
  lien: '/etudiant/documents',
};

describe('envoyerRelances', () => {
  it('enregistre chaque relance puis place l’email dans la file, sans l’envoyer', async () => {
    const planifierEmail = vi.fn().mockResolvedValue(undefined);
    const dep = {
      trouver: vi.fn().mockResolvedValue([relance, { ...relance, utilisateurId: 'u2' }]),
      enregistrer: vi
        .fn()
        .mockResolvedValueOnce({ email: 'a@example.test', prenom: 'Aya' })
        .mockResolvedValueOnce(null),
      planifierEmail,
      urlWeb: 'http://localhost:3000',
    };
    expect(await envoyerRelances(dep)).toEqual({ envoyees: 1 });
    expect(planifierEmail).toHaveBeenCalledTimes(1);
    expect(planifierEmail.mock.calls[0]![0]).toMatchObject({
      destinataire: 'a@example.test',
      sujet: 'Documents',
    });
    expect(planifierEmail.mock.calls[0]![0].texte).toContain(
      'http://localhost:3000/etudiant/documents',
    );
  });
});
