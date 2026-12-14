import type { Redis } from 'ioredis';

export interface EtatCompteur {
  total: number;
  /** Temps restant avant la remise à zéro de la fenêtre (0 si le compteur n'existe pas). */
  resteMs: number;
}

/** Compteurs à fenêtre fixe : le premier incrément ouvre une fenêtre de `fenetreMs`. */
export interface StockageCompteurs {
  incrementer(cle: string, fenetreMs: number): Promise<EtatCompteur>;
  lire(cle: string): Promise<EtatCompteur>;
  effacer(cle: string): Promise<void>;
}

export const STOCKAGE_COMPTEURS = Symbol('STOCKAGE_COMPTEURS');

/** Compteurs partagés entre toutes les instances de l'API. */
export class CompteursRedis implements StockageCompteurs {
  constructor(private readonly redis: Redis) {}

  async incrementer(cle: string, fenetreMs: number): Promise<EtatCompteur> {
    const resultats = await this.redis
      .multi()
      .incr(cle)
      .pexpire(cle, fenetreMs, 'NX') // la fenêtre n'est posée qu'au premier incrément
      .pttl(cle)
      .exec();
    const erreur = resultats?.find(([e]) => e)?.[0];
    if (!resultats || erreur) throw erreur ?? new Error('Transaction Redis annulée');
    return { total: Number(resultats[0]![1]), resteMs: Math.max(0, Number(resultats[2]![1])) };
  }

  async lire(cle: string): Promise<EtatCompteur> {
    const [total, resteMs] = await Promise.all([this.redis.get(cle), this.redis.pttl(cle)]);
    return { total: Number(total ?? 0), resteMs: Math.max(0, resteMs) };
  }

  async effacer(cle: string): Promise<void> {
    await this.redis.del(cle);
  }
}

/** Compteurs en mémoire, pour les tests (une seule instance, horloge injectable). */
export class CompteursMemoire implements StockageCompteurs {
  private readonly compteurs = new Map<string, { total: number; finMs: number }>();

  constructor(private readonly maintenant: () => number = Date.now) {}

  async incrementer(cle: string, fenetreMs: number): Promise<EtatCompteur> {
    const actuel = this.valide(cle) ?? { total: 0, finMs: this.maintenant() + fenetreMs };
    actuel.total += 1;
    this.compteurs.set(cle, actuel);
    return { total: actuel.total, resteMs: actuel.finMs - this.maintenant() };
  }

  async lire(cle: string): Promise<EtatCompteur> {
    const actuel = this.valide(cle);
    return actuel
      ? { total: actuel.total, resteMs: actuel.finMs - this.maintenant() }
      : { total: 0, resteMs: 0 };
  }

  async effacer(cle: string): Promise<void> {
    this.compteurs.delete(cle);
  }

  vider(): void {
    this.compteurs.clear();
  }

  private valide(cle: string) {
    const actuel = this.compteurs.get(cle);
    if (actuel && actuel.finMs <= this.maintenant()) this.compteurs.delete(cle);
    return this.compteurs.get(cle);
  }
}
