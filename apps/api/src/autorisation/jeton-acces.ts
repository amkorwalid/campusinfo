import { Role } from '@campusinfo/shared';
import { Inject, Injectable } from '@nestjs/common';
import { jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';
import { CONFIG, type Config } from '../config/config.ts';
import type { UtilisateurConnecte } from './types.ts';

/** Durée de vie du jeton d'accès. Au-delà, le web le renouvelle avec le jeton de rafraîchissement. */
export const DUREE_ACCES_SECONDES = 15 * 60;

const EMETTEUR = 'campusinfo-api';
const AUDIENCE = 'campusinfo';

const contenu = z.object({ sub: z.uuid(), role: z.enum(Object.values(Role)) });

/** Jetons d'accès : JWT HS256 courts, qui portent l'identifiant et le rôle de l'utilisateur. */
@Injectable()
export class JetonsAcces {
  private readonly cle: Uint8Array;

  constructor(@Inject(CONFIG) config: Pick<Config, 'JWT_SECRET'>) {
    this.cle = new TextEncoder().encode(config.JWT_SECRET);
  }

  signer(utilisateur: UtilisateurConnecte, maintenant = new Date()): Promise<string> {
    const emisA = Math.floor(maintenant.getTime() / 1000);
    return new SignJWT({ role: utilisateur.role })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(utilisateur.id)
      .setIssuer(EMETTEUR)
      .setAudience(AUDIENCE)
      .setIssuedAt(emisA)
      .setExpirationTime(emisA + DUREE_ACCES_SECONDES)
      .sign(this.cle);
  }

  /** Utilisateur du jeton, ou null s'il est expiré, falsifié ou mal formé. */
  async verifier(jeton: string): Promise<UtilisateurConnecte | null> {
    try {
      const { payload } = await jwtVerify(jeton, this.cle, {
        algorithms: ['HS256'],
        issuer: EMETTEUR,
        audience: AUDIENCE,
      });
      const lu = contenu.safeParse(payload);
      return lu.success ? { id: lu.data.sub, role: lu.data.role } : null;
    } catch {
      return null;
    }
  }
}
