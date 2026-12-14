import { HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { valider } from './validation.ts';

const schema = z.object({ email: z.email(), motDePasse: z.string().min(12) });

describe('valider', () => {
  it('renvoie les données converties', () => {
    expect(valider(schema, { email: 'a@b.test', motDePasse: 'x'.repeat(12) })).toEqual({
      email: 'a@b.test',
      motDePasse: 'x'.repeat(12),
    });
  });

  it('répond 400 en nommant les champs, sans recopier les valeurs', () => {
    let erreur: HttpException | undefined;
    try {
      valider(schema, { email: 'pas-un-email', motDePasse: 'trop-court' });
    } catch (e) {
      erreur = e as HttpException;
    }
    expect(erreur?.getStatus()).toBe(400);
    const corps = erreur?.getResponse();
    expect(corps).toMatchObject({ code: 'DONNEES_INVALIDES', champs: ['email', 'motDePasse'] });
    expect(JSON.stringify(corps)).not.toContain('trop-court');
    expect(JSON.stringify(corps)).not.toContain('pas-un-email');
  });

  it('accepte un corps absent comme invalide', () => {
    expect(() => valider(schema, undefined)).toThrow(HttpException);
  });
});
