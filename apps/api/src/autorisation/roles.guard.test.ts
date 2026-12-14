import type { Role } from '@campusinfo/shared';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { RolesGuard } from './roles.guard.ts';

const contexte = (role: Role | undefined): ExecutionContext =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ utilisateur: role ? { id: 'u', role } : undefined }),
    }),
  }) as unknown as ExecutionContext;

const guard = (requis: Role[] | undefined) =>
  new RolesGuard({ getAllAndOverride: () => requis } as unknown as Reflector);

describe('RolesGuard', () => {
  it('laisse passer quand la route ne demande aucun rôle', () => {
    expect(guard(undefined).canActivate(contexte('ETUDIANT'))).toBe(true);
  });

  it('admet l’administrateur sur une route conseiller', () => {
    expect(guard(['CONSEILLER']).canActivate(contexte('ADMINISTRATEUR'))).toBe(true);
  });

  it.each([
    [['CONSEILLER'], 'ETUDIANT'],
    [['ADMINISTRATEUR'], 'CONSEILLER'],
    [['ADMINISTRATEUR'], 'ETUDIANT'],
  ] as const)('refuse %s à un %s (403)', (requis, role) => {
    expect(() => guard([...requis]).canActivate(contexte(role))).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });

  it('refuse sans utilisateur', () => {
    expect(() => guard(['CONSEILLER']).canActivate(contexte(undefined))).toThrow();
  });
});
