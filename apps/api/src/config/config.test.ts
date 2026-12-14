import { describe, expect, it } from 'vitest';
import { chargerConfig } from './config.ts';

const envValide = {
  WEB_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://u:secret-db@localhost:5432/campusinfo',
  REDIS_URL: 'redis://localhost:6379',
  S3_ENDPOINT: 'http://localhost:9000',
  S3_REGION: 'us-east-1',
  S3_ACCESS_KEY: 'cle',
  S3_SECRET_KEY: 'secret-s3',
  S3_BUCKET: 'campusinfo-documents',
  S3_FORCE_PATH_STYLE: 'true',
};

describe('chargerConfig', () => {
  it('lit et convertit les variables', () => {
    const config = chargerConfig(envValide);
    expect(config.API_PORT).toBe(3001);
    expect(config.S3_FORCE_PATH_STYLE).toBe(true);
  });

  it('nomme les variables manquantes sans afficher de valeur', () => {
    const { DATABASE_URL: _, ...incomplet } = envValide;
    const erreur = (() => {
      try {
        chargerConfig({ ...incomplet, S3_SECRET_KEY: '' });
      } catch (e) {
        return (e as Error).message;
      }
      return '';
    })();
    expect(erreur).toContain('DATABASE_URL');
    expect(erreur).toContain('S3_SECRET_KEY');
    expect(erreur).not.toContain('secret-db');
    expect(erreur).not.toContain('secret-s3');
  });
});
