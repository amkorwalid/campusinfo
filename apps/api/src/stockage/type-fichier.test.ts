import { describe, expect, it } from 'vitest';
import { detecterTypeFichier } from './type-fichier.ts';

describe('detecterTypeFichier', () => {
  it('reconnaît PDF, JPEG et PNG par leur signature', () => {
    expect(detecterTypeFichier(Buffer.from('%PDF-1.7\n...'))).toBe('application/pdf');
    expect(detecterTypeFichier(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]))).toBe('image/jpeg');
    expect(
      detecterTypeFichier(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])),
    ).toBe('image/png');
  });

  it('refuse un exécutable, un script, un HTML ou un fichier vide déguisés', () => {
    expect(detecterTypeFichier(Buffer.from('MZ\x90\x00'))).toBeNull(); // exécutable Windows
    expect(detecterTypeFichier(Buffer.from('<html><script>alert(1)</script>'))).toBeNull();
    expect(
      detecterTypeFichier(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')),
    ).toBeNull();
    expect(detecterTypeFichier(Buffer.from('PK\x03\x04'))).toBeNull(); // zip, docx
    expect(detecterTypeFichier(Buffer.alloc(0))).toBeNull();
  });

  it('refuse une signature tronquée', () => {
    expect(detecterTypeFichier(Buffer.from('%PDF'))).toBeNull();
    expect(detecterTypeFichier(Buffer.from([0xff, 0xd8]))).toBeNull();
  });
});
