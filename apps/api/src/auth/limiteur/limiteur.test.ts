import { describe, expect, it } from 'vitest';
import { TropDeTentatives } from '../../commun/erreurs.ts';
import { CompteursMemoire } from './compteurs.ts';
import { Limiteur } from './limiteur.ts';

const regle = { nom: 'test', max: 3, fenetreMs: 60_000 };

const preparer = () => {
  let maintenant = 1_000_000;
  const compteurs = new CompteursMemoire(() => maintenant);
  return {
    limiteur: new Limiteur(compteurs),
    compteurs,
    avancer: (ms: number) => (maintenant += ms),
  };
};

describe('Limiteur', () => {
  it('bloque après le nombre d’échecs permis, puis débloque à la fin de la fenêtre', async () => {
    const { limiteur, avancer } = preparer();
    for (let i = 0; i < 3; i++) {
      await limiteur.verifier(regle, 'a@example.test');
      await limiteur.compter(regle, 'a@example.test');
    }
    const erreur = await limiteur.verifier(regle, 'a@example.test').catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(TropDeTentatives);
    expect((erreur as TropDeTentatives).getStatus()).toBe(429);
    expect((erreur as TropDeTentatives).reessayerDansSecondes).toBe(60);

    avancer(60_000);
    await expect(limiteur.verifier(regle, 'a@example.test')).resolves.toBeUndefined();
  });

  it('compte chaque sujet séparément et se remet à zéro sur effacer', async () => {
    const { limiteur } = preparer();
    for (let i = 0; i < 3; i++) await limiteur.compter(regle, 'a@example.test');
    await expect(limiteur.verifier(regle, 'b@example.test')).resolves.toBeUndefined();
    await limiteur.effacer(regle, 'a@example.test');
    await expect(limiteur.verifier(regle, 'a@example.test')).resolves.toBeUndefined();
  });

  it('consommer accepte max requêtes puis répond 429', async () => {
    const { limiteur } = preparer();
    for (let i = 0; i < 3; i++) await limiteur.consommer(regle, '203.0.113.7');
    await expect(limiteur.consommer(regle, '203.0.113.7')).rejects.toBeInstanceOf(TropDeTentatives);
  });

  it('ne met ni l’email ni l’IP en clair dans la clé', async () => {
    const vues: string[] = [];
    const compteurs = new CompteursMemoire();
    const espion = {
      incrementer: (cle: string, f: number) => (vues.push(cle), compteurs.incrementer(cle, f)),
      lire: (cle: string) => (vues.push(cle), compteurs.lire(cle)),
      effacer: (cle: string) => compteurs.effacer(cle),
    };
    const limiteur = new Limiteur(espion);
    await limiteur.compter(regle, 'a@example.test');
    await limiteur.verifier(regle, '203.0.113.7');
    expect(vues.join(' ')).not.toMatch(/example\.test|203\.0\.113\.7/);
  });
});
