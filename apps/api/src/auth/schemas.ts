import { z } from 'zod';
import { schemaMotDePasse } from './mots-de-passe.ts';

/** Email normalisé : sans espaces, en minuscules (l'unicité en base est sensible à la casse). */
export const schemaEmail = z.string().trim().toLowerCase().max(254).pipe(z.email());

const texte = (max: number) => z.string().trim().min(1).max(max);

export const schemaInscription = z.object({
  prenom: texte(100),
  nom: texte(100),
  email: schemaEmail,
  telephone: z.string().trim().max(30).optional(),
  motDePasse: schemaMotDePasse,
  // Loi 09-08 : l'inscription exige le consentement explicite, horodaté à l'enregistrement.
  consentement: z.literal(true),
});

export const schemaConnexion = z.object({
  email: schemaEmail,
  // Pas de règle de longueur minimale ici : un ancien mot de passe doit pouvoir être saisi.
  motDePasse: z.string().min(1).max(128),
});

export const schemaJeton = z.object({ jeton: z.string().min(1).max(100) });

export const schemaDemandeEmail = z.object({ email: schemaEmail });

export const schemaReinitialisation = z.object({
  jeton: z.string().min(1).max(100),
  motDePasse: schemaMotDePasse,
});
