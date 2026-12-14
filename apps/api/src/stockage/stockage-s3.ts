import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { DUREE_URL_SIGNEE_SECONDES } from '@campusinfo/shared';
import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, type Config } from '../config/config.ts';
import { S3 } from '../infra/infra.module.ts';
import type { OptionsUrl, Stockage } from './stockage.ts';

@Injectable()
export class StockageS3 implements Stockage {
  constructor(
    @Inject(S3) private readonly s3: S3Client,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async deposer(cle: string, contenu: Buffer, typeMime: string): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.config.S3_BUCKET,
        Key: cle,
        Body: contenu,
        ContentType: typeMime,
        ...(this.config.S3_CHIFFREMENT ? { ServerSideEncryption: 'AES256' as const } : {}),
      }),
    );
  }

  urlSignee(cle: string, options: OptionsUrl = {}): Promise<string> {
    return getSignedUrl(
      this.s3,
      new GetObjectCommand({
        Bucket: this.config.S3_BUCKET,
        Key: cle,
        ResponseContentType: options.typeMime,
        ResponseContentDisposition: 'inline',
      }),
      { expiresIn: options.dureeSecondes ?? DUREE_URL_SIGNEE_SECONDES },
    );
  }

  async lire(cle: string): Promise<Buffer> {
    const reponse = await this.s3.send(
      new GetObjectCommand({ Bucket: this.config.S3_BUCKET, Key: cle }),
    );
    if (!reponse.Body) throw new Error('Fichier vide ou introuvable');
    return Buffer.from(await reponse.Body.transformToByteArray());
  }

  async supprimer(cle: string): Promise<void> {
    await this.s3.send(new DeleteObjectCommand({ Bucket: this.config.S3_BUCKET, Key: cle }));
  }
}
