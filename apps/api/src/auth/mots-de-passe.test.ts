import { describe, expect, it } from 'vitest';
import {
  empreinteInutilisable,
  hacherMotDePasse,
  schemaMotDePasse,
  verifierMotDePasse,
  verifierPourRien,
} from './mots-de-passe.ts';

describe('mots de passe', () => {
  it('hache avec Argon2id et vérifie', async () => {
    const empreinte = await hacherMotDePasse('un mot de passe solide');
    expect(empreinte).toMatch(/^\$argon2id\$/);
    expect(empreinte).not.toContain('un mot de passe solide');
    expect(await verifierMotDePasse(empreinte, 'un mot de passe solide')).toBe(true);
    expect(await verifierMotDePasse(empreinte, 'un autre mot de passe')).toBe(false);
  });

  it('ne lève pas sur une empreinte mal formée', async () => {
    expect(await verifierMotDePasse('pas-une-empreinte', 'x')).toBe(false);
  });

  it('une empreinte inutilisable n’accepte aucun mot de passe', async () => {
    expect(await verifierMotDePasse(await empreinteInutilisable(), '')).toBe(false);
  });

  it('verifierPourRien répond toujours faux', async () => {
    expect(await verifierPourRien('nimporte quoi')).toBe(false);
  });

  it('exige 12 à 128 caractères', () => {
    expect(schemaMotDePasse.safeParse('x'.repeat(11)).success).toBe(false);
    expect(schemaMotDePasse.safeParse('x'.repeat(12)).success).toBe(true);
    expect(schemaMotDePasse.safeParse('x'.repeat(129)).success).toBe(false);
  });
});
