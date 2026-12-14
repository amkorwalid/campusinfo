import { describe, expect, it } from 'vitest';
import { empreinte, genererJeton } from './jetons.ts';

describe('jetons', () => {
  it('génère des jetons distincts de 256 bits, sûrs dans une URL', () => {
    const jeton = genererJeton();
    expect(jeton).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(genererJeton()).not.toBe(jeton);
  });

  it('calcule une empreinte stable qui ne contient pas le jeton', () => {
    const jeton = genererJeton();
    expect(empreinte(jeton)).toBe(empreinte(jeton));
    expect(empreinte(jeton)).toMatch(/^[0-9a-f]{64}$/);
    expect(empreinte(jeton)).not.toContain(jeton);
  });
});
