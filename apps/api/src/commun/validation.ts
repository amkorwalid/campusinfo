import { HttpStatus } from '@nestjs/common';
import type { z } from 'zod';
import { ErreurMetier } from './erreurs.ts';

/**
 * Valide un corps de requête. En cas d'erreur : 400 avec la liste des champs fautifs,
 * jamais les valeurs reçues (mots de passe, données personnelles).
 */
export const valider = <S extends z.ZodType>(schema: S, donnees: unknown): z.output<S> => {
  const resultat = schema.safeParse(donnees);
  if (!resultat.success) {
    const champs = [
      ...new Set(resultat.error.issues.map((issue) => issue.path.join('.') || '(corps)')),
    ];
    throw new ErreurMetier(HttpStatus.BAD_REQUEST, 'DONNEES_INVALIDES', 'Données invalides', {
      champs,
    });
  }
  return resultat.data;
};
