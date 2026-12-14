import { randomUUID } from 'node:crypto';
import type { Prisma } from '@campusinfo/db';
import { HttpStatus, Injectable } from '@nestjs/common';
import { JetonsAcces } from '../autorisation/jeton-acces.ts';
import type { JetonsSession } from '../autorisation/cookies.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { empreinte, genererJeton } from './jetons.ts';

/** Durée de vie d'un jeton de rafraîchissement (renouvelé à chaque usage). */
export const DUREE_SESSION_MS = 14 * 24 * 60 * 60 * 1000;

type Client = PrismaService | Prisma.TransactionClient;

const sessionInvalide = () =>
  new ErreurMetier(HttpStatus.UNAUTHORIZED, 'NON_AUTHENTIFIE', 'Session absente ou expirée');

/**
 * Sessions : un jeton de rafraîchissement opaque par connexion, tourné à chaque usage.
 * Un jeton déjà tourné qui revient est un rejeu (jeton volé ou copié) : toute la famille est révoquée.
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jetonsAcces: JetonsAcces,
  ) {}

  async ouvrir(
    utilisateur: UtilisateurConnecte,
    client: Client = this.prisma,
    famille: string = randomUUID(),
  ): Promise<JetonsSession> {
    const jetonRafraichissement = genererJeton();
    const expirationRafraichissement = new Date(Date.now() + DUREE_SESSION_MS);
    await client.sessionUtilisateur.create({
      data: {
        empreinte: empreinte(jetonRafraichissement),
        famille,
        dateExpiration: expirationRafraichissement,
        utilisateurId: utilisateur.id,
      },
    });
    return {
      jetonAcces: await this.jetonsAcces.signer(utilisateur),
      jetonRafraichissement,
      expirationRafraichissement,
    };
  }

  /** Tourne le jeton : l'ancien est révoqué, un nouveau de la même famille est émis. */
  async rafraichir(
    jeton: string,
  ): Promise<{ session: JetonsSession; utilisateur: UtilisateurConnecte }> {
    const session = await this.prisma.sessionUtilisateur.findUnique({
      where: { empreinte: empreinte(jeton) },
      include: { utilisateur: { select: { id: true, role: true, statutCompte: true } } },
    });
    if (!session) throw sessionInvalide();

    const maintenant = new Date();
    if (session.dateRevocation) {
      await this.revoquerFamille(session.famille);
      throw sessionInvalide();
    }
    if (session.dateExpiration <= maintenant) throw sessionInvalide();
    if (session.utilisateur.statutCompte !== 'ACTIF') {
      await this.revoquerFamille(session.famille);
      throw sessionInvalide();
    }

    return this.prisma.$transaction(async (tx) => {
      // Atomique : si une autre requête a tourné ce jeton entre-temps, c'est aussi un rejeu.
      const { count } = await tx.sessionUtilisateur.updateMany({
        where: { id: session.id, dateRevocation: null },
        data: { dateRevocation: maintenant },
      });
      if (count !== 1) throw sessionInvalide();
      const utilisateur = { id: session.utilisateur.id, role: session.utilisateur.role };
      return { session: await this.ouvrir(utilisateur, tx, session.famille), utilisateur };
    });
  }

  /** Déconnexion : révoque la session de ce jeton (sans erreur s'il est inconnu). */
  async revoquer(jeton: string): Promise<void> {
    await this.prisma.sessionUtilisateur.updateMany({
      where: { empreinte: empreinte(jeton), dateRevocation: null },
      data: { dateRevocation: new Date() },
    });
  }

  /** Révoque toutes les sessions d'un utilisateur (nouveau mot de passe). */
  async revoquerTout(utilisateurId: string, client: Client = this.prisma): Promise<void> {
    await client.sessionUtilisateur.updateMany({
      where: { utilisateurId, dateRevocation: null },
      data: { dateRevocation: new Date() },
    });
  }

  private async revoquerFamille(famille: string): Promise<void> {
    await this.prisma.sessionUtilisateur.updateMany({
      where: { famille, dateRevocation: null },
      data: { dateRevocation: new Date() },
    });
  }
}
