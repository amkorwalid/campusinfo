import { S3Client } from '@aws-sdk/client-s3';
import { describe, expect, it } from 'vitest';
import type { Config } from '../config/config.ts';
import { StockageS3 } from './stockage-s3.ts';

const s3 = new S3Client({
  endpoint: 'http://stockage.test:9000',
  region: 'us-east-1',
  forcePathStyle: true,
  credentials: { accessKeyId: 'cle', secretAccessKey: 'secret' },
});
const config = { S3_BUCKET: 'documents', S3_CHIFFREMENT: true } as Config;

describe('StockageS3.urlSignee', () => {
  it('signe une URL valable 5 minutes par défaut', async () => {
    const url = new URL(await new StockageS3(s3, config).urlSignee('dossiers/d1/doc.pdf'));
    expect(url.pathname).toBe('/documents/dossiers/d1/doc.pdf');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
  });
});
