import type { TypeMimeDocument } from '@campusinfo/shared';

const commence = (contenu: Buffer, octets: readonly number[]): boolean =>
  contenu.length >= octets.length && octets.every((o, i) => contenu[i] === o);

/**
 * Type réel d'un fichier, lu dans ses premiers octets (signature), pas dans son nom ni dans
 * l'en-tête Content-Type, que le client choisit librement. Renvoie null pour tout autre format.
 */
export const detecterTypeFichier = (contenu: Buffer): TypeMimeDocument | null => {
  if (commence(contenu, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf'; // %PDF-
  if (commence(contenu, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (commence(contenu, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  return null;
};

export const EXTENSION_PAR_TYPE: Readonly<Record<TypeMimeDocument, string>> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};
