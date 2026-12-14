import type { PrismaClient } from '@campusinfo/db';
import { describe, expect, it, vi } from 'vitest';
import { traiterExpirationDocuments } from './expiration-documents.ts';

describe('traiterExpirationDocuments', () => {
  it('exécute la requête d’expiration à la date donnée et renvoie le nombre de documents expirés', async () => {
    const executeRaw = vi.fn().mockResolvedValue(3);
    const prisma = { $executeRaw: executeRaw } as unknown as PrismaClient;
    const resultat = await traiterExpirationDocuments(prisma, new Date('2027-01-02T02:00:00Z'));
    expect(resultat).toEqual({ expires: 3 });
    expect(executeRaw).toHaveBeenCalledTimes(1);
    expect(executeRaw.mock.calls[0]?.slice(1)).toEqual(['2027-01-02']);
  });
});
