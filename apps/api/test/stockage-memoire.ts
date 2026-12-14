import type { OptionsUrl, Stockage } from '../src/stockage/stockage.ts';

/** Stockage en mémoire des tests d'intégration : mêmes garanties que le vrai (clé → contenu, URL signée). */
export class StockageMemoire implements Stockage {
  readonly objets = new Map<string, { contenu: Buffer; typeMime: string }>();
  /** Durées demandées pour chaque URL signée, dans l'ordre. */
  readonly durees: number[] = [];
  echecDepot = false;

  async deposer(cle: string, contenu: Buffer, typeMime: string): Promise<void> {
    if (this.echecDepot) throw new Error('stockage indisponible');
    this.objets.set(cle, { contenu, typeMime });
  }

  async urlSignee(cle: string, options: OptionsUrl = {}): Promise<string> {
    if (!this.objets.has(cle)) throw new Error('objet absent');
    this.durees.push(options.dureeSecondes ?? 300);
    return `https://stockage.test/${cle}?X-Amz-Expires=${options.dureeSecondes ?? 300}&X-Amz-Signature=fausse`;
  }

  async lire(cle: string): Promise<Buffer> {
    const objet = this.objets.get(cle);
    if (!objet) throw new Error('objet absent');
    return objet.contenu;
  }

  async supprimer(cle: string): Promise<void> {
    this.objets.delete(cle);
  }

  vider(): void {
    this.objets.clear();
    this.durees.length = 0;
    this.echecDepot = false;
  }
}
