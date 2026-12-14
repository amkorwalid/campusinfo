import { randomUUID } from 'node:crypto';
import { TAILLE_MAX_DOCUMENT_OCTETS, type TypeMimeDocument } from '@campusinfo/shared';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ErreurMetier } from '../commun/erreurs.ts';
import { STOCKAGE, type Stockage } from './stockage.ts';
import { detecterTypeFichier, EXTENSION_PAR_TYPE } from './type-fichier.ts';

/** Contrôle et dépôt des fichiers rattachés à un dossier : documents, lettres des universités. */
@Injectable()
export class FichiersDossier {
  constructor(@Inject(STOCKAGE) private readonly stockage: Stockage) {}

  /**
   * Vérifie la taille et le type réel du contenu (PDF, JPEG, PNG), puis le dépose, chiffré, sous une
   * clé interne : ni le nom d'origine ni l'identité de l'étudiant n'y figurent.
   * Si l'écriture en base échoue ensuite, l'appelant retire le fichier avec `retirer()`.
   */
  async deposer(
    dossierId: string,
    contenu: Buffer,
  ): Promise<{ cle: string; typeMime: TypeMimeDocument }> {
    if (contenu.length === 0) {
      throw new ErreurMetier(HttpStatus.BAD_REQUEST, 'DONNEES_INVALIDES', 'Fichier vide', {
        champs: ['fichier'],
      });
    }
    if (contenu.length > TAILLE_MAX_DOCUMENT_OCTETS) {
      throw new ErreurMetier(
        HttpStatus.PAYLOAD_TOO_LARGE,
        'FICHIER_TROP_GRAND',
        `Le fichier dépasse ${TAILLE_MAX_DOCUMENT_OCTETS / 1024 / 1024} Mo`,
      );
    }
    const typeMime = detecterTypeFichier(contenu);
    if (!typeMime) {
      throw new ErreurMetier(
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
        'TYPE_FICHIER_INVALIDE',
        'Format non accepté : PDF, JPG ou PNG uniquement',
      );
    }
    const cle = `dossiers/${dossierId}/documents/${randomUUID()}.${EXTENSION_PAR_TYPE[typeMime]}`;
    await this.stockage.deposer(cle, contenu, typeMime);
    return { cle, typeMime };
  }

  /** Retire un fichier déposé qu'aucune ligne de base ne référence (échec de nettoyage sans conséquence). */
  async retirer(cle: string): Promise<void> {
    await this.stockage.supprimer(cle).catch(() => undefined);
  }
}
