import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Ip,
  Post,
  Req,
  Res,
  UseFilters,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  COOKIE_RAFRAICHISSEMENT,
  effacerCookiesSession,
  poserCookiesSession,
} from '../autorisation/cookies.ts';
import { Public, UtilisateurCourant } from '../autorisation/decorateurs.ts';
import type { RequeteApi, UtilisateurConnecte } from '../autorisation/types.ts';
import { ErreurMetier } from '../commun/erreurs.ts';
import { FiltreTropDeTentatives } from '../commun/filtre-trop-de-tentatives.ts';
import { valider } from '../commun/validation.ts';
import { CONFIG, type Config } from '../config/config.ts';
import { AuthService, type SessionOuverte, type UtilisateurPublic } from './auth.service.ts';
import { REGLES, Limiteur } from './limiteur/limiteur.ts';
import {
  schemaConnexion,
  schemaDemandeEmail,
  schemaInscription,
  schemaJeton,
  schemaReinitialisation,
} from './schemas.ts';
import { SessionsService } from './sessions.service.ts';

const MESSAGE_EMAIL_ENVOYE =
  'Si un compte correspond à cet email, un message vient de lui être envoyé.';

/** /api/auth : routes publiques, sauf `moi`. Les jetons de session ne passent que par des cookies. */
@Controller('auth')
@UseFilters(FiltreTropDeTentatives)
export class AuthController {
  private readonly securise: boolean;

  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly limiteur: Limiteur,
    @Inject(CONFIG) config: Config,
  ) {
    this.securise = config.NODE_ENV === 'production';
  }

  @Public()
  @Post('inscription')
  @HttpCode(HttpStatus.CREATED)
  async inscrire(@Body() corps: unknown, @Ip() ip: string): Promise<{ message: string }> {
    await this.limiteur.consommer(REGLES.inscription, ip);
    await this.auth.inscrire(valider(schemaInscription, corps));
    return { message: 'Compte créé. Vérifiez votre boîte mail pour l’activer.' };
  }

  @Public()
  @Post('activation')
  @HttpCode(HttpStatus.OK)
  async activer(
    @Body() corps: unknown,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<{ utilisateur: UtilisateurPublic }> {
    const { jeton } = valider(schemaJeton, corps);
    return this.ouvrirSession(reponse, await this.auth.activer(jeton));
  }

  @Public()
  @Post('activation/renvoyer')
  @HttpCode(HttpStatus.ACCEPTED)
  async renvoyerActivation(@Body() corps: unknown, @Ip() ip: string) {
    await this.limiteur.consommer(REGLES.renvoiActivation, ip);
    await this.auth.renvoyerActivation(valider(schemaDemandeEmail, corps).email);
    return { message: MESSAGE_EMAIL_ENVOYE };
  }

  @Public()
  @Post('connexion')
  @HttpCode(HttpStatus.OK)
  async connecter(
    @Body() corps: unknown,
    @Ip() ip: string,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<{ utilisateur: UtilisateurPublic }> {
    const { email, motDePasse } = valider(schemaConnexion, corps);
    return this.ouvrirSession(reponse, await this.auth.connecter(email, motDePasse, ip));
  }

  /** Nouveau jeton d'accès à partir du cookie de rafraîchissement, qui est tourné au passage. */
  @Public()
  @Post('rafraichir')
  @HttpCode(HttpStatus.OK)
  async rafraichir(
    @Req() requete: RequeteApi,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<{ ok: true }> {
    const jeton: unknown = requete.cookies?.[COOKIE_RAFRAICHISSEMENT];
    try {
      if (typeof jeton !== 'string') {
        throw new ErreurMetier(HttpStatus.UNAUTHORIZED, 'NON_AUTHENTIFIE', 'Session absente');
      }
      const { session } = await this.sessions.rafraichir(jeton);
      poserCookiesSession(reponse, session, this.securise);
      return { ok: true };
    } catch (erreur) {
      effacerCookiesSession(reponse, this.securise);
      throw erreur;
    }
  }

  @Public()
  @Post('deconnexion')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deconnecter(
    @Req() requete: RequeteApi,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<void> {
    const jeton: unknown = requete.cookies?.[COOKIE_RAFRAICHISSEMENT];
    if (typeof jeton === 'string') await this.sessions.revoquer(jeton);
    effacerCookiesSession(reponse, this.securise);
  }

  @Public()
  @Post('mot-de-passe/oubli')
  @HttpCode(HttpStatus.ACCEPTED)
  async demanderReinitialisation(@Body() corps: unknown, @Ip() ip: string) {
    await this.limiteur.consommer(REGLES.motDePasseOublie, ip);
    await this.auth.demanderReinitialisation(valider(schemaDemandeEmail, corps).email);
    return { message: MESSAGE_EMAIL_ENVOYE };
  }

  /** Sert aussi à l'invitation d'un membre de l'équipe (choix du premier mot de passe). */
  @Public()
  @Post('mot-de-passe/reinitialiser')
  @HttpCode(HttpStatus.OK)
  async reinitialiser(
    @Body() corps: unknown,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<{ utilisateur: UtilisateurPublic }> {
    const { jeton, motDePasse } = valider(schemaReinitialisation, corps);
    return this.ouvrirSession(reponse, await this.auth.reinitialiser(jeton, motDePasse));
  }

  @Get('moi')
  moi(@UtilisateurCourant() utilisateur: UtilisateurConnecte) {
    return this.auth.moi(utilisateur);
  }

  private ouvrirSession(
    reponse: Response,
    { session, utilisateur }: SessionOuverte,
  ): { utilisateur: UtilisateurPublic } {
    poserCookiesSession(reponse, session, this.securise);
    return { utilisateur };
  }
}
