// Lectures publiques de l'API par le serveur Next (pages du site public). Si l'API ne répond pas, le site
// reste affiché avec ses textes par défaut : une panne de l'API ne doit pas rendre le site muet.
import { CONTENU_SITE_PAR_DEFAUT } from '@campusinfo/shared';

const API = process.env.NEXT_PUBLIC_API_URL;
const REVALIDATION_SECONDES = 60;

const lire = async <T>(chemin: string, secours: T): Promise<T> => {
  if (!API) return secours;
  try {
    const reponse = await fetch(`${API}${chemin}`, { next: { revalidate: REVALIDATION_SECONDES } });
    return reponse.ok ? ((await reponse.json()) as T) : secours;
  } catch {
    return secours;
  }
};

export interface Pays {
  id: string;
  code: string;
  nom: string;
}
export interface UniversitePublique {
  id: string;
  nom: string;
  ville: string;
}
export interface ProgrammePublic {
  id: string;
  intitule: string;
  niveau: string;
  universite: { id: string; nom: string; ville: string };
}
export interface DocumentRequisPublic {
  id: string;
  type: string;
  obligatoire: boolean;
}
export interface TemoignagePublic {
  id: string;
  nom: string;
  destination: string | null;
  texte: string;
}

export const lireContenu = () =>
  lire<Record<string, string>>('/site/contenu', { ...CONTENU_SITE_PAR_DEFAUT });
export const lireTemoignages = () => lire<TemoignagePublic[]>('/site/temoignages', []);
export const lireDestinations = () => lire<Pays[]>('/catalogue/pays', []);
export const lireUniversites = (paysId: string) =>
  lire<UniversitePublique[]>(`/catalogue/pays/${paysId}/universites`, []);
export const lireProgrammes = (paysId: string) =>
  lire<ProgrammePublic[]>(`/catalogue/programmes?paysId=${paysId}`, []);
export const lireDocumentsRequis = (paysId: string) =>
  lire<DocumentRequisPublic[]>(`/catalogue/pays/${paysId}/documents-requis`, []);

/** « Titre|Description » par ligne → étapes de la page d'accueil. */
export const lireEtapes = (texte: string | undefined): { titre: string; description: string }[] =>
  (texte ?? '')
    .split('\n')
    .map((ligne) => ligne.split('|'))
    .filter(([titre]) => titre?.trim())
    .map(([titre, ...reste]) => ({ titre: titre!.trim(), description: reste.join('|').trim() }));

export const URL_SITE = process.env.WEB_URL ?? 'http://localhost:3000';
