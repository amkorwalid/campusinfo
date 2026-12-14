import { describe, expect, it } from 'vitest';
import { lireFragment } from './fragment';

describe('lireFragment', () => {
  it('lit le jeton et le drapeau d’invitation', () => {
    expect(lireFragment('#jeton=abc_DEF-1&invitation=1')).toEqual({
      jeton: 'abc_DEF-1',
      invitation: true,
    });
    expect(lireFragment('#jeton=abc')).toEqual({ jeton: 'abc', invitation: false });
  });

  it('sans jeton : null', () => {
    expect(lireFragment('')).toEqual({ jeton: null, invitation: false });
    expect(lireFragment('#jeton=')).toEqual({ jeton: null, invitation: false });
  });
});
