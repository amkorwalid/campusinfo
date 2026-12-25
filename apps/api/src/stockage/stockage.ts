// Stockage des fichiers. On n'enregistre en base que la clé de stockage, jamais d'URL (CLAUDE.md).
// Le bucket est privé : un fichier n'est lisible que par une URL signée de courte durée.

export const STOCKAGE = Symbol('STOCKAGE');

export interface OptionsUrl {
  /** Durée de validité en secondes (5 minutes par défaut : DUREE_URL_SIGNEE_SECONDES). */
  dureeSecondes?: number;
  typeMime?: string;
}

export interface Stockage {
  /** Dépose un fichier, chiffré au repos, sous une clé interne. */
  deposer(cle: string, contenu: Buffer, typeMime: string): Promise<void>;
  /** URL de lecture signée, à durée limitée. */
  urlSignee(cle: string, options?: OptionsUrl): Promise<string>;
  /** Contenu d'un fichier (traitements internes, jamais renvoyé tel quel par l'API). */
  lire(cle: string): Promise<Buffer>;
  supprimer(cle: string): Promise<void>;
}
