/**
 * Écriture CSV pour Excel : séparateur « ; » (réglages français), BOM UTF-8, guillemets doublés.
 * Une cellule qui commence par = + - @ ou une tabulation serait interprétée comme une formule par
 * un tableur : on la préfixe d'une apostrophe (injection CSV).
 */
const cellule = (valeur: unknown): string => {
  if (valeur === null || valeur === undefined) return '';
  let texte = valeur instanceof Date ? valeur.toISOString() : String(valeur);
  if (/^[=+\-@\t\r]/.test(texte)) texte = `'${texte}`;
  return /[";\n\r]/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte;
};

export const versCsv = (entetes: string[], lignes: unknown[][]): string =>
  `﻿${[entetes, ...lignes].map((l) => l.map(cellule).join(';')).join('\r\n')}\r\n`;
