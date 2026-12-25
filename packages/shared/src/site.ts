// Contenu du site public géré par l'administrateur. Les textes par défaut sont en français ;
// aucun chiffre n'est affiché tant que l'agence n'a pas saisi et vérifié le sien.
export const CONTENU_SITE_PAR_DEFAUT = {
  'accueil.titre': 'Étudiez à l’étranger, accompagné pas à pas',
  'accueil.sousTitre':
    'Campus Info vous guide de l’orientation jusqu’à votre arrivée : choix du programme, dossier, candidatures, visa et logement.',
  'accueil.etapes':
    'Bilan d’orientation|Parlez-nous de votre projet : un conseiller vous propose des programmes adaptés.\nDossier et candidatures|Nous préparons vos documents et déposons vos candidatures.\nVisa|Nous suivons chaque étape de votre demande de visa.\nDépart|Logement et accueil à l’aéroport : vous arrivez sereinement.',
  'contact.telephone': '',
  'contact.email': '',
  'contact.adresse': '',
  'contact.horaires': '',
  // Chiffres : vides par défaut, à renseigner par l'agence après vérification.
  'chiffres.accompagnes': '',
  'chiffres.visas': '',
  'chiffres.universites': '',
} as const;

export type CleContenuSite = keyof typeof CONTENU_SITE_PAR_DEFAUT;
export const CLES_CONTENU_SITE = Object.keys(CONTENU_SITE_PAR_DEFAUT) as CleContenuSite[];
export const estCleContenuSite = (cle: string): cle is CleContenuSite =>
  Object.hasOwn(CONTENU_SITE_PAR_DEFAUT, cle);
