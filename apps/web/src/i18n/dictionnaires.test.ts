import { describe, expect, it } from 'vitest';
import { DICTIONNAIRES, DIRECTION, langueDisponible, LANGUES, traduire } from './dictionnaires';

describe('dictionnaires', () => {
  it('ont les mêmes clés dans les trois langues, sans texte vide', () => {
    const cles = Object.keys(DICTIONNAIRES.fr).sort();
    for (const langue of LANGUES) {
      expect(Object.keys(DICTIONNAIRES[langue]).sort(), langue).toEqual(cles);
      expect(
        Object.values(DICTIONNAIRES[langue]).every((t) => t.trim().length > 0),
        langue,
      ).toBe(true);
    }
  });

  it('l’arabe se lit de droite à gauche, le français et l’anglais de gauche à droite', () => {
    expect(DIRECTION).toEqual({ fr: 'ltr', en: 'ltr', ar: 'rtl' });
  });

  it('retombe sur le français pour une langue inconnue ou pas encore ouverte', () => {
    expect(langueDisponible(undefined)).toBe('fr');
    expect(langueDisponible('de')).toBe('fr');
    expect(langueDisponible('ar')).toBe('fr');
    expect(traduire('en', 'nav.accueil')).toBe('Home');
  });
});
