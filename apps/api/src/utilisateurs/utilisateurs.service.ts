import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { JetonsCompte } from '../auth/jetons-compte.service.ts';
import { empreinteInutilisable } from '../auth/mots-de-passe.ts';
import { schemaEmail } from '../auth/schemas.ts';
import type { UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { estDoublon } from '../commun/prisma.ts';
import { CONFIG, type Config } from '../config/config.ts';
import { PrismaService } from '../infra/prisma.service.ts';
import { emailInvitation } from '../notifications/emails.ts';
import {
  FILE_EMAILS,
  type FileEmails,
  planifierEmailAvecJeton,
} from '../notifications/file-emails.ts';

const texte = (max: number) => z.string().trim().min(1).max(max);

/** Compte de l'équipe : l'inscription publique ne crée que des étudiants. */
export const schemaCompteEquipe = z.object({
  prenom: texte(100),
  nom: texte(100),
  email: schemaEmail,
  telephone: z.string().trim().max(30).optional(),
  role: z.enum(['CONSEILLER', 'ADMINISTRATEUR']),
  specialite: z.string().trim().max(100).optional(),
});

export const schemaFiltreUtilisateurs = z.object({
  role: z.enum(['ETUDIANT', 'CONSEILLER', 'ADMINISTRATEUR']).optional(),
  recherche: z.string().trim().max(100).optional(),
});
export const schemaStatutCompte = z.object({ statutCompte: z.enum(['ACTIF', 'DESACTIVE']) });

const emailDejaUtilise = () =>
  new ErreurMetier(
    HttpStatus.CONFLICT,
    'EMAIL_DEJA_UTILISE',
    'Un compte existe déjà avec cet email',
  );

@Injectable()
export class UtilisateursService {
  private readonly logger = new Logger('Utilisateurs');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jetons: JetonsCompte,
    @Inject(FILE_EMAILS) private readonly emails: FileEmails,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  /**
   * Crée un conseiller ou un administrateur INACTIF (l'administrateur hérite de Conseiller : profil
   * Conseiller dans les deux cas), sans mot de passe utilisable. Il choisit le sien par le lien
   * d'invitation. Action tracée dans le journal d'audit.
   */
  async creerCompteEquipe(
    donnees: z.output<typeof schemaCompteEquipe>,
    acteur: UtilisateurConnecte,
    adresseIP: string,
  ) {
    const existant = await this.prisma.utilisateur.findUnique({
      where: { email: donnees.email },
      select: { id: true },
    });
    if (existant) throw emailDejaUtilise();

    const motDePasseHash = await empreinteInutilisable();
    let resultat;
    try {
      resultat = await this.prisma.$transaction(async (tx) => {
        const utilisateur = await tx.utilisateur.create({
          data: {
            prenom: donnees.prenom,
            nom: donnees.nom,
            email: donnees.email,
            telephone: donnees.telephone || null,
            motDePasseHash,
            role: donnees.role,
            statutCompte: 'INACTIF',
            conseiller: { create: { specialite: donnees.specialite || null } },
          },
          select: {
            id: true,
            prenom: true,
            nom: true,
            email: true,
            role: true,
            statutCompte: true,
          },
        });
        await tx.journalAudit.create({
          data: {
            action: 'UTILISATEUR_CREE',
            entite: 'Utilisateur',
            entiteId: utilisateur.id,
            acteurId: acteur.id,
            adresseIP,
          },
        });
        const jeton = await this.jetons.creer(tx, utilisateur.id, 'INVITATION');
        return { utilisateur, jeton };
      });
    } catch (erreur) {
      if (estDoublon(erreur)) throw emailDejaUtilise();
      throw erreur;
    }

    const { utilisateur, jeton } = resultat;
    await planifierEmailAvecJeton(
      this.emails,
      this.logger,
      'invitation',
      emailInvitation(
        utilisateur.email,
        utilisateur.prenom,
        `${this.config.WEB_URL}/reinitialisation#jeton=${jeton}&invitation=1`,
      ),
    );
    return utilisateur;
  }

  /** Liste des comptes (administrateur) : jamais le hash du mot de passe. */
  lister(filtre: z.output<typeof schemaFiltreUtilisateurs>) {
    const q = filtre.recherche;
    return this.prisma.utilisateur.findMany({
      where: {
        ...(filtre.role ? { role: filtre.role } : {}),
        ...(q
          ? {
              OR: [
                { nom: { contains: q, mode: 'insensitive' } },
                { prenom: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ role: 'asc' }, { nom: 'asc' }, { id: 'asc' }],
      take: 500,
      select: {
        id: true,
        prenom: true,
        nom: true,
        email: true,
        telephone: true,
        role: true,
        statutCompte: true,
        dateCreation: true,
      },
    });
  }

  /**
   * Active ou désactive un compte, avec révocation de ses sessions. L'administrateur ne peut pas
   * désactiver son propre compte (il se verrouillerait dehors). Tracé dans le journal d'audit.
   */
  async changerStatut(
    id: string,
    statutCompte: 'ACTIF' | 'DESACTIVE',
    acteur: UtilisateurConnecte,
    adresseIP: string,
  ) {
    if (id === acteur.id && statutCompte === 'DESACTIVE') {
      throw new ErreurMetier(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'TRANSITION_INTERDITE',
        'Vous ne pouvez pas désactiver votre propre compte',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const existant = await tx.utilisateur.findUnique({
        where: { id },
        select: { statutCompte: true },
      });
      if (!existant) {
        throw new ErreurMetier(HttpStatus.NOT_FOUND, 'INTROUVABLE', 'Utilisateur introuvable');
      }
      if (existant.statutCompte === 'INACTIF') {
        throw new ErreurMetier(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'TRANSITION_INTERDITE',
          'Ce compte n’est pas encore activé par son titulaire',
        );
      }
      const utilisateur = await tx.utilisateur.update({
        where: { id },
        data: { statutCompte },
        select: { id: true, prenom: true, nom: true, email: true, role: true, statutCompte: true },
      });
      if (statutCompte === 'DESACTIVE') {
        await tx.sessionUtilisateur.updateMany({
          where: { utilisateurId: id, dateRevocation: null },
          data: { dateRevocation: new Date() },
        });
      }
      await tx.journalAudit.create({
        data: {
          action: statutCompte === 'ACTIF' ? 'UTILISATEUR_REACTIVE' : 'UTILISATEUR_DESACTIVE',
          entite: 'Utilisateur',
          entiteId: id,
          acteurId: acteur.id,
          adresseIP,
        },
      });
      return utilisateur;
    });
  }
}
