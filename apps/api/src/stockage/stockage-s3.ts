import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { DUREE_URL_SIGNEE_SECONDES } from '@campusinfo/shared';
import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, type Config } from '../config/config.ts';
import { S3 } from '../infra/infra.module.ts';
import type { OptionsUrl, Stockage } from './stockage.ts';

@Injectable()
export class StockageS3 implements Stockage {
  /** Client qui ne sert qu'à signer : la signature est locale, il n'ouvre aucune connexion. */
  private readonly signataire: S3Client;

  constructor(
    @Inject(S3) private readonly s3: S3Client,
    @Inject(CONFIG) private readonly config: Config,
  ) {
    this.signataire = config.S3_PUBLIC_ENDPOINT
      ? new S3Client({
          endpoint: config.S3_PUBLIC_ENDPOINT,
          region: config.S3_REGION,
          forcePathStyle: config.S3_FORCE_PATH_STYLE,
          credentials: { accessKeyId: config.S3_ACCESS_KEY, secretAccessKey: config.S3_SECRET_KEY },
        })
      : s3;
  }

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
      this.signataire,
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
