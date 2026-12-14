import { TypeDocument } from '@campusinfo/shared';
import { z } from 'zod';

export const schemaEnvoiDocument = z.object({
  type: z.enum(Object.values(TypeDocument) as [TypeDocument, ...TypeDocument[]]),
});

export const schemaDecisionDocument = z.object({
  statut: z.enum(['VALIDE', 'REJETE']),
  motif: z.string().trim().max(1000).optional(),
  // Date d'expiration du document lui-même (ex. passeport). Sinon : envoi + validité du document requis.
  dateExpiration: z.iso.date().optional(),
});

export const schemaDestination = z.object({ paysId: z.uuid() });

export const schemaDemandeNouvelleVersion = z.object({
  motif: z.string().trim().max(1000).optional(),
});
