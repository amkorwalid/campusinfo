import { Inject, Injectable } from '@nestjs/common';
import { TropDeTentatives } from '../../commun/erreurs.ts';
import { empreinte } from '../jetons.ts';
import { STOCKAGE_COMPTEURS, type StockageCompteurs } from './compteurs.ts';

const MINUTE = 60 * 1000;

export interface Regle {
  nom: string;
  max: number;
  fenetreMs: number;
}

/** Limites de l'authentification. Les clés sont des empreintes : ni email ni IP en clair dans Redis. */
export const REGLES = {
  /** Échecs de connexion sur un même compte. */
  connexionCompte: { nom: 'connexion:compte', max: 5, fenetreMs: 15 * MINUTE },
  /** Échecs de connexion depuis une même IP, tous comptes confondus. */
  connexionIp: { nom: 'connexion:ip', max: 20, fenetreMs: 15 * MINUTE },
  inscription: { nom: 'inscription:ip', max: 10, fenetreMs: 60 * MINUTE },
  renvoiActivation: { nom: 'renvoi-activation:ip', max: 10, fenetreMs: 60 * MINUTE },
  demandeRendezVous: { nom: 'rendez-vous:ip', max: 5, fenetreMs: 60 * MINUTE },
  motDePasseOublie: { nom: 'mot-de-passe-oublie:ip', max: 10, fenetreMs: 60 * MINUTE },
} as const satisfies Record<string, Regle>;

@Injectable()
export class Limiteur {
  constructor(@Inject(STOCKAGE_COMPTEURS) private readonly compteurs: StockageCompteurs) {}

  /** 429 si la limite est déjà atteinte, sans compter cette tentative. */
  async verifier(regle: Regle, sujet: string): Promise<void> {
    const { total, resteMs } = await this.compteurs.lire(this.cle(regle, sujet));
    if (total >= regle.max) throw new TropDeTentatives(resteMs);
  }

  /** Compte un échec (connexion). */
  async compter(regle: Regle, sujet: string): Promise<void> {
    await this.compteurs.incrementer(this.cle(regle, sujet), regle.fenetreMs);
  }

  /** Compte la requête et répond 429 au-delà de la limite (inscription, demandes d'email). */
  async consommer(regle: Regle, sujet: string): Promise<void> {
    const { total, resteMs } = await this.compteurs.incrementer(
      this.cle(regle, sujet),
      regle.fenetreMs,
    );
    if (total > regle.max) throw new TropDeTentatives(resteMs);
  }

  async effacer(regle: Regle, sujet: string): Promise<void> {
    await this.compteurs.effacer(this.cle(regle, sujet));
  }

  private cle(regle: Regle, sujet: string): string {
    return `limite:${regle.nom}:${empreinte(sujet)}`;
  }
}
