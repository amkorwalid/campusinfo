import { HttpStatus } from '@nestjs/common';
import { z } from 'zod';
import { ErreurMetier } from './erreurs.ts';

const uuid = z.uuid();

/** Identifiant d'URL : un UUID, sinon 404 (comme une ressource inconnue, sans révéler le format attendu). */
export const identifiantOu404 = (valeur: string, nom = 'Ressource'): string => {
  const resultat = uuid.safeParse(valeur);
  if (!resultat.success)
    throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', `${nom} introuvable`);
  return resultat.data;
};
