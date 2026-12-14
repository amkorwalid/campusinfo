// PDF minimal sans dépendance : texte seul, police Helvetica (police standard, aucun fichier à embarquer),
// accents en WinAnsi. Suffisant pour un reçu d'une page.
import type { DonneesRecu } from '@campusinfo/db';

const REMPLACEMENTS: Record<string, string> = {
  '’': "'",
  '‘': "'",
  '“': '"',
  '”': '"',
  '–': '-',
  '—': '-',
  '…': '...',
  œ: 'oe',
  Œ: 'OE',
  ' ': ' ',
  ' ': ' ',
};

/** Texte échappé pour une chaîne PDF, en octets Latin-1 (couvre le français hors œ, remplacé). */
const echapper = (texte: string): string =>
  [...texte]
    .map((c) => REMPLACEMENTS[c] ?? c)
    .map((c) => (c.charCodeAt(0) > 255 ? '?' : c))
    .join('')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

interface Ligne {
  texte: string;
  taille: number;
  gras?: boolean;
}

/** Assemble un PDF d'une page à partir de lignes de texte, de haut en bas. */
export const pdfDeLignes = (lignes: Ligne[]): Buffer => {
  let y = 800;
  const contenu = lignes
    .map((l) => {
      y -= l.taille + 6;
      return `BT /${l.gras ? 'F2' : 'F1'} ${l.taille} Tf 50 ${y} Td (${echapper(l.texte)}) Tj ET`;
    })
    .join('\n');
  const objets = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(contenu, 'latin1')} >>\nstream\n${contenu}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ];
  let sortie = '%PDF-1.4\n';
  const positions: number[] = [];
  objets.forEach((o, i) => {
    positions.push(Buffer.byteLength(sortie, 'latin1'));
    sortie += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const debutXref = Buffer.byteLength(sortie, 'latin1');
  sortie += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n`;
  sortie += positions.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('');
  sortie += `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${debutXref}\n%%EOF\n`;
  return Buffer.from(sortie, 'latin1');
};

const montant = (valeur: string, devise: string) => `${valeur} ${devise}`;

/** Reçu d'un paiement : facture, lignes, montant reçu, total payé et reste dû. */
export const genererRecuPdf = (d: DonneesRecu): Buffer =>
  pdfDeLignes([
    { texte: 'Campus Info', taille: 20, gras: true },
    { texte: `Reçu de paiement - facture ${d.numeroFacture}`, taille: 14, gras: true },
    { texte: `Dossier : ${d.referenceDossier}`, taille: 11 },
    { texte: `Étudiant : ${d.etudiant.prenom} ${d.etudiant.nom}`, taille: 11 },
    { texte: `Date de réception : ${d.dateReception.toISOString().slice(0, 10)}`, taille: 11 },
    {
      texte: `Mode : ${d.mode === 'ESPECES' ? 'Espèces' : 'Virement'}${d.referenceVirement ? ` (réf. ${d.referenceVirement})` : ''}`,
      taille: 11,
    },
    { texte: '', taille: 8 },
    { texte: 'Détail de la facture', taille: 12, gras: true },
    ...d.lignes.map((l) => ({
      texte: `${l.libelle} - ${l.quantite} x ${montant(l.prixUnitaire, d.devise)}`,
      taille: 10,
    })),
    { texte: '', taille: 8 },
    { texte: `Montant reçu : ${montant(d.montant, d.devise)}`, taille: 13, gras: true },
    { texte: `Total de la facture : ${montant(d.totalFacture, d.devise)}`, taille: 11 },
    { texte: `Total payé : ${montant(d.totalPaye, d.devise)}`, taille: 11 },
    { texte: `Reste dû : ${montant(d.resteDu, d.devise)}`, taille: 11 },
  ]);
