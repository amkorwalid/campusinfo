import { describe, expect, it } from 'vitest';
import { versCsv } from './csv.ts';

describe('versCsv', () => {
  it('commence par un BOM, sépare par « ; » et termine les lignes par CRLF', () => {
    expect(versCsv(['a', 'b'], [[1, 'x']])).toBe('﻿a;b\r\n1;x\r\n');
  });

  it('met entre guillemets les cellules avec « ; », guillemet ou retour à la ligne', () => {
    expect(versCsv(['t'], [['a;b'], ['dit "oui"'], ['l1\nl2']])).toBe(
      '﻿t\r\n"a;b"\r\n"dit ""oui"""\r\n"l1\nl2"\r\n',
    );
  });

  it('neutralise les formules de tableur (injection CSV)', () => {
    const csv = versCsv(
      ['n'],
      [['=HYPERLINK("http://x")'], ['+1'], ['-1'], ['@SUM(A1)'], ['\tcmd']],
    );
    for (const ligne of csv.split('\r\n').slice(1, 6))
      expect(ligne.replace(/^"/, '')).toMatch(/^'/);
  });

  it('écrit les dates en ISO et les valeurs absentes vides', () => {
    expect(versCsv(['d', 'v'], [[new Date('2026-12-14T07:00:00Z'), null]])).toBe(
      '﻿d;v\r\n2026-12-14T07:00:00.000Z;\r\n',
    );
  });
});
