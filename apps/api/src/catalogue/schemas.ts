import { TypeDocument } from '@campusinfo/shared';
import { z } from 'zod';

const texte = (max: number) => z.string().trim().min(1).max(max);
const montant = z.number().min(0).max(100_000_000).multipleOf(0.01);
const date = z.iso.date();

export const schemaPays = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/), // ISO 3166-1 alpha-2
  nom: texte(100),
});

export const schemaUniversite = z.object({
  nom: texte(200),
  ville: texte(100),
  paysId: z.uuid(),
});

export const schemaProgramme = z.object({
  intitule: texte(200),
  niveau: texte(50),
  frais: montant.nullable().optional(),
  dateLimiteCandidature: date.nullable().optional(),
  universiteId: z.uuid(),
});

export const schemaDocumentRequis = z.object({
  type: z.enum(Object.values(TypeDocument) as [TypeDocument, ...TypeDocument[]]),
  obligatoire: z.boolean().default(true),
  // Durée de validité en jours à partir de l'envoi (relevé bancaire : 90). Absente : pas d'expiration.
  validiteJours: z.number().int().min(1).max(3650).nullable().optional(),
  etape: z.string().trim().max(100).nullable().optional(),
});

export const schemaPaysModif = schemaPays.partial();
export const schemaUniversiteModif = schemaUniversite.partial();
export const schemaProgrammeModif = schemaProgramme.partial();
export const schemaDocumentRequisModif = schemaDocumentRequis.partial();

export const schemaFiltreProgrammes = z.object({
  paysId: z.uuid().optional(),
  niveau: z.string().trim().max(50).optional(),
});
