import { ModePaiement, TypeFacture } from '@campusinfo/shared';
import { z } from 'zod';

const montant = z.number().positive().max(100_000_000).multipleOf(0.01);

export const schemaPrestation = z.object({
  libelle: z.string().trim().min(1).max(200),
  prix: z.number().min(0).max(100_000_000).multipleOf(0.01),
  acompte: z.boolean().default(false),
});
export const schemaPrestationModif = schemaPrestation.partial();

export const schemaFacture = z.object({
  type: z.enum(Object.values(TypeFacture) as [TypeFacture, ...TypeFacture[]]),
  lignes: z
    .array(
      z.object({ prestationId: z.uuid(), quantite: z.number().int().min(1).max(1000).default(1) }),
    )
    .min(1)
    .max(50),
  dateEcheance: z.iso.date().optional(),
});

export const schemaPaiement = z
  .object({
    montant,
    mode: z.enum(Object.values(ModePaiement) as [ModePaiement, ...ModePaiement[]]),
    referenceVirement: z.string().trim().min(1).max(100).optional(),
    dateReception: z.iso.date(),
  })
  .refine((p) => p.mode !== 'VIREMENT' || !!p.referenceVirement, {
    path: ['referenceVirement'],
    message: 'Référence du virement obligatoire',
  })
  .refine((p) => new Date(`${p.dateReception}T00:00:00Z`).getTime() <= Date.now() + 86_400_000, {
    path: ['dateReception'],
    message: 'La date de réception ne peut pas être dans le futur',
  });
