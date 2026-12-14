import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { JobEmail, Role } from '@campusinfo/shared';
import type { z } from 'zod';
import type { JetonsSession } from '../autorisation/cookies.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { estDoublon } from '../commun/prisma.ts';
import { CONFIG, type Config } from '../config/config.ts';
import { DossierService } from '../dossiers/dossier.service.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { emailActivation, emailReinitialisation } from '../notifications/emails.ts';
import {
  FILE_EMAILS,
  type FileEmails,
  planifierEmailAvecJeton,
} from '../notifications/file-emails.ts';
import { JetonsCompte } from './jetons-compte.service.ts';
import { REGLES, Limiteur } from './limiteur/limiteur.ts';
import { hacherMotDePasse, verifierMotDePasse, verifierPourRien } from './mots-de-passe.ts';
import type { schemaInscription } from './schemas.ts';
import { SessionsService } from './sessions.service.ts';

/** Ce que le web reçoit de l'utilisateur connecté. */
export interface UtilisateurPublic {
  id: string;
  prenom: string;
  nom: string;
  role: Role;
}

export interface SessionOuverte {
  session: JetonsSession;
  utilisateur: UtilisateurPublic;
}

const SELECTION_PUBLIC = { id: true, prenom: true, nom: true, role: true } as const;

const jetonInvalide = () =>
  new ErreurMetier(
    HttpStatus.GONE,
    'JETON_INVALIDE',
    'Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.',
  );

const emailDejaUtilise = () =>
  new ErreurMetier(
    HttpStatus.CONFLICT,
    'EMAIL_DEJA_UTILISE',
    'Un compte existe déjà avec cet email. Connectez-vous ou utilisez « mot de passe oublié ».',
  );

/** Inscription, activation, connexion, mot de passe oublié (séquence 6 de docs/uml). */
@Injectable()
export class AuthService {
  private readonly logger = new Logger('Auth');

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
    private readonly jetons: JetonsCompte,
    private readonly dossiers: DossierService,
    private readonly limiteur: Limiteur,
    @Inject(FILE_EMAILS) private readonly emails: FileEmails,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  /**
   * Une transaction crée l'Utilisateur INACTIF, l'Etudiant (consentement horodaté), le Dossier PROSPECT
   * et le jeton d'activation ; l'email part ensuite par la file de jobs.
   */
  async inscrire(donnees: z.output<typeof schemaInscription>): Promise<void> {
    const existant = await this.prisma.utilisateur.findUnique({
      where: { email: donnees.email },
      select: { id: true },
    });
    if (existant) throw emailDejaUtilise();

    const motDePasseHash = await hacherMotDePasse(donnees.motDePasse);
    let jeton: string;
    try {
      jeton = await this.prisma.$transaction(async (tx) => {
        const utilisateur = await tx.utilisateur.create({
          data: {
            prenom: donnees.prenom,
            nom: donnees.nom,
            email: donnees.email,
            telephone: donnees.telephone || null,
            motDePasseHash,
            role: 'ETUDIANT',
            statutCompte: 'INACTIF',
            etudiant: { create: { consentementDonnees: new Date() } },
          },
        });
        await this.dossiers.creerALInscription(tx, utilisateur.id);
        return this.jetons.creer(tx, utilisateur.id, 'ACTIVATION');
      });
    } catch (erreur) {
      if (estDoublon(erreur)) throw emailDejaUtilise(); // inscription simultanée avec le même email
      throw erreur;
    }

    await this.envoyer(
      'activation',
      emailActivation(donnees.email, donnees.prenom, this.lien('activation', jeton)),
    );
  }

  /** Activation en POST depuis la page du lien : compte ACTIF, jeton consommé, session ouverte. */
  async activer(jeton: string): Promise<SessionOuverte> {
    return this.prisma.$transaction(async (tx) => {
      const consomme = await this.jetons.consommer(tx, jeton, ['ACTIVATION']);
      if (!consomme) throw jetonInvalide();
      const { count } = await tx.utilisateur.updateMany({
        where: { id: consomme.utilisateurId, statutCompte: 'INACTIF' },
        data: { statutCompte: 'ACTIF' },
      });
      const utilisateur = await tx.utilisateur.findUniqueOrThrow({
        where: { id: consomme.utilisateurId },
        select: { ...SELECTION_PUBLIC, statutCompte: true },
      });
      // Un compte désactivé par l'administrateur ne se réactive pas par un ancien lien.
      if (count === 0 && utilisateur.statutCompte !== 'ACTIF') throw jetonInvalide();
      const { statutCompte: _, ...publicUtilisateur } = utilisateur;
      return {
        session: await this.sessions.ouvrir(publicUtilisateur, tx),
        utilisateur: publicUtilisateur,
      };
    });
  }

  /** Nouvel email d'activation si le compte étudiant existe et n'est pas activé. Ne dit jamais lequel. */
  async renvoyerActivation(email: string): Promise<void> {
    const utilisateur = await this.prisma.utilisateur.findUnique({ where: { email } });
    if (!utilisateur || utilisateur.statutCompte !== 'INACTIF' || utilisateur.role !== 'ETUDIANT') {
      return;
    }
    const jeton = await this.jetons.creer(this.prisma, utilisateur.id, 'ACTIVATION');
    await this.envoyer(
      'activation',
      emailActivation(email, utilisateur.prenom, this.lien('activation', jeton)),
    );
  }

  /**
   * Connexion. Limite : 5 échecs par compte et 20 par IP sur 15 minutes. Un email inconnu et un
   * mauvais mot de passe donnent la même réponse, dans le même temps.
   */
  async connecter(email: string, motDePasse: string, ip: string): Promise<SessionOuverte> {
    await this.limiteur.verifier(REGLES.connexionCompte, email);
    await this.limiteur.verifier(REGLES.connexionIp, ip);

    const utilisateur = await this.prisma.utilisateur.findUnique({ where: { email } });
    const valide = utilisateur
      ? await verifierMotDePasse(utilisateur.motDePasseHash, motDePasse)
      : await verifierPourRien(motDePasse);
    if (!utilisateur || !valide) {
      await this.limiteur.compter(REGLES.connexionCompte, email);
      await this.limiteur.compter(REGLES.connexionIp, ip);
      throw new ErreurMetier(
        HttpStatus.UNAUTHORIZED,
        'IDENTIFIANTS_INVALIDES',
        'Email ou mot de passe incorrect',
      );
    }
    await this.limiteur.effacer(REGLES.connexionCompte, email);

    // Le mot de passe est juste : on peut dire pourquoi le compte est fermé.
    if (utilisateur.statutCompte === 'INACTIF') {
      throw new ErreurMetier(
        HttpStatus.FORBIDDEN,
        'COMPTE_INACTIF',
        'Compte pas encore activé : ouvrez le lien reçu par email, ou demandez un nouvel email.',
      );
    }
    if (utilisateur.statutCompte === 'DESACTIVE') {
      throw new ErreurMetier(
        HttpStatus.FORBIDDEN,
        'COMPTE_DESACTIVE',
        "Compte désactivé : contactez l'agence.",
      );
    }
    const publicUtilisateur = {
      id: utilisateur.id,
      prenom: utilisateur.prenom,
      nom: utilisateur.nom,
      role: utilisateur.role,
    };
    return {
      session: await this.sessions.ouvrir(publicUtilisateur),
      utilisateur: publicUtilisateur,
    };
  }

  /** Mot de passe oublié : email envoyé si le compte existe et n'est pas désactivé. Ne dit jamais lequel. */
  async demanderReinitialisation(email: string): Promise<void> {
    const utilisateur = await this.prisma.utilisateur.findUnique({ where: { email } });
    if (!utilisateur || utilisateur.statutCompte === 'DESACTIVE') return;
    const jeton = await this.jetons.creer(this.prisma, utilisateur.id, 'REINITIALISATION');
    await this.envoyer(
      'reinitialisation',
      emailReinitialisation(email, utilisateur.prenom, this.lien('reinitialisation', jeton)),
    );
  }

  /**
   * Nouveau mot de passe, avec un jeton de réinitialisation ou d'invitation (compte de l'équipe).
   * Le jeton prouve l'accès à la boîte mail : un compte INACTIF devient ACTIF. Toutes les sessions
   * existantes sont révoquées, puis une nouvelle est ouverte.
   */
  async reinitialiser(jeton: string, motDePasse: string): Promise<SessionOuverte> {
    const motDePasseHash = await hacherMotDePasse(motDePasse);
    return this.prisma.$transaction(async (tx) => {
      const consomme = await this.jetons.consommer(tx, jeton, ['REINITIALISATION', 'INVITATION']);
      if (!consomme) throw jetonInvalide();
      const actuel = await tx.utilisateur.findUniqueOrThrow({
        where: { id: consomme.utilisateurId },
        select: { statutCompte: true },
      });
      if (actuel.statutCompte === 'DESACTIVE') throw jetonInvalide();
      const utilisateur = await tx.utilisateur.update({
        where: { id: consomme.utilisateurId },
        data: { motDePasseHash, statutCompte: 'ACTIF' },
        select: SELECTION_PUBLIC,
      });
      await this.sessions.revoquerTout(utilisateur.id, tx);
      return { session: await this.sessions.ouvrir(utilisateur, tx), utilisateur };
    });
  }

  /** Profil de l'utilisateur connecté et, pour un étudiant, son dossier en cours. */
  async moi(connecte: UtilisateurConnecte) {
    const utilisateur = await this.prisma.utilisateur.findUnique({
      where: { id: connecte.id },
      select: {
        ...SELECTION_PUBLIC,
        email: true,
        etudiant: {
          select: {
            dossiers: {
              where: { statut: { not: 'ARCHIVE' } },
              select: { id: true, reference: true, statut: true },
            },
          },
        },
      },
    });
    if (!utilisateur) {
      throw new ErreurMetier(HttpStatus.UNAUTHORIZED, 'NON_AUTHENTIFIE', 'Session invalide');
    }
    const { etudiant, ...profil } = utilisateur;
    return { ...profil, dossierActif: etudiant?.dossiers[0] ?? null };
  }

  private lien(page: 'activation' | 'reinitialisation', jeton: string): string {
    // Jeton dans le fragment (#) : jamais envoyé au serveur web, ni dans un en-tête Referer.
    return `${this.config.WEB_URL}/${page}#jeton=${jeton}`;
  }

  private envoyer(nom: string, job: JobEmail): Promise<void> {
    return planifierEmailAvecJeton(this.emails, this.logger, nom, job);
  }
}
