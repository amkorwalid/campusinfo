import { cookies } from 'next/headers';
import { type Langue, langueDisponible } from './dictionnaires';

/** Langue du visiteur (cookie « langue »), côté serveur. */
export const lireLangue = async (): Promise<Langue> =>
  langueDisponible((await cookies()).get('langue')?.value);
