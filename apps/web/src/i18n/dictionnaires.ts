// Textes fixes du site public. Le français est la référence : en et ar doivent avoir exactement les mêmes clés
// (le typage l'impose). Les traductions sont à faire relire par l'agence avant leur ouverture au public.
export const LANGUES = ['fr', 'en', 'ar'] as const;
export type Langue = (typeof LANGUES)[number];
export const LANGUE_PAR_DEFAUT: Langue = 'fr';
/** Langues ouvertes au public. L'anglais et l'arabe sont préparés (textes, sens de lecture) mais pas encore proposés. */
export const LANGUES_OUVERTES: readonly Langue[] = ['fr'];

export const DIRECTION: Record<Langue, 'ltr' | 'rtl'> = { fr: 'ltr', en: 'ltr', ar: 'rtl' };
export const NOM_LANGUE: Record<Langue, string> = { fr: 'Français', en: 'English', ar: 'العربية' };

const fr = {
  'nav.accueil': 'Accueil',
  'nav.destinations': 'Destinations',
  'nav.rappel': 'Être rappelé',
  'nav.connexion': 'Se connecter',
  'nav.inscription': 'Créer un compte',
  'nav.langue': 'Langue',
  'hero.titre': 'Étudiez à l’étranger, accompagné pas à pas',
  'hero.sousTitre':
    'Campus Info vous guide de l’orientation jusqu’à votre arrivée : choix du programme, dossier, candidatures, visa et logement.',
  'hero.cta': 'Être rappelé gratuitement',
  'hero.cta2': 'Créer mon compte',
  'etapes.titre': 'Comment ça marche',
  'destinations.titre': 'Nos destinations',
  'destinations.aucune': 'Les destinations seront bientôt publiées.',
  'destinations.voir': 'Voir la destination',
  'destination.universites': 'Universités',
  'destination.programmes': 'Programmes',
  'destination.documents': 'Documents à préparer',
  'destination.obligatoire': 'obligatoire',
  'destination.facultatif': 'facultatif',
  'destination.aucun': 'Aucune information pour le moment.',
  'destination.retour': 'Toutes les destinations',
  'chiffres.accompagnes': 'étudiants accompagnés',
  'chiffres.visas': 'visas obtenus',
  'chiffres.universites': 'universités partenaires',
  'temoignages.titre': 'Ils nous ont fait confiance',
  'rappel.titre': 'Parlons de votre projet',
  'rappel.intro':
    'Laissez-nous vos coordonnées : un conseiller vous rappelle à l’heure de votre choix.',
  'rappel.nom': 'Nom et prénom',
  'rappel.telephone': 'Téléphone',
  'rappel.email': 'Email (facultatif)',
  'rappel.date': 'Date et heure souhaitées',
  'rappel.canal': 'Comment être contacté ?',
  'rappel.canal.AGENCE': 'À l’agence',
  'rappel.canal.TELEPHONE': 'Par téléphone',
  'rappel.canal.VISIO': 'En visioconférence',
  'rappel.consentement':
    'J’accepte que Campus Info utilise ces informations pour me recontacter au sujet de mon projet d’études (loi 09-08). Je peux demander leur suppression à tout moment.',
  'rappel.politique': 'Politique de confidentialité',
  'rappel.envoyer': 'Envoyer ma demande',
  'rappel.merci': 'Merci ! Votre demande est enregistrée : un conseiller vous contactera.',
  'rappel.erreur': 'Votre demande n’a pas pu être envoyée. Vérifiez les champs puis réessayez.',
  'rappel.creneau': 'Ce créneau n’est plus disponible : choisissez une autre heure.',
  'pied.slogan': 'Orientation et accompagnement des étudiants.',
  'pied.contact': 'Contact',
  'pied.legal': 'Informations légales',
  'pied.confidentialite': 'Confidentialité',
  'pied.droits': 'Tous droits réservés.',
  'confidentialite.titre': 'Politique de confidentialité',
} as const;

export type Dictionnaire = Record<keyof typeof fr, string>;

const en: Dictionnaire = {
  'nav.accueil': 'Home',
  'nav.destinations': 'Destinations',
  'nav.rappel': 'Request a call',
  'nav.connexion': 'Log in',
  'nav.inscription': 'Create an account',
  'nav.langue': 'Language',
  'hero.titre': 'Study abroad, supported step by step',
  'hero.sousTitre':
    'Campus Info guides you from orientation to your arrival: choosing a programme, your file, applications, visa and housing.',
  'hero.cta': 'Request a free call back',
  'hero.cta2': 'Create my account',
  'etapes.titre': 'How it works',
  'destinations.titre': 'Our destinations',
  'destinations.aucune': 'Destinations will be published soon.',
  'destinations.voir': 'See the destination',
  'destination.universites': 'Universities',
  'destination.programmes': 'Programmes',
  'destination.documents': 'Documents to prepare',
  'destination.obligatoire': 'required',
  'destination.facultatif': 'optional',
  'destination.aucun': 'No information yet.',
  'destination.retour': 'All destinations',
  'chiffres.accompagnes': 'students supported',
  'chiffres.visas': 'visas obtained',
  'chiffres.universites': 'partner universities',
  'temoignages.titre': 'They trusted us',
  'rappel.titre': 'Let’s talk about your project',
  'rappel.intro': 'Leave your details: an advisor will call you back at the time you choose.',
  'rappel.nom': 'Full name',
  'rappel.telephone': 'Phone',
  'rappel.email': 'Email (optional)',
  'rappel.date': 'Preferred date and time',
  'rappel.canal': 'How would you like to be contacted?',
  'rappel.canal.AGENCE': 'At the agency',
  'rappel.canal.TELEPHONE': 'By phone',
  'rappel.canal.VISIO': 'By video call',
  'rappel.consentement':
    'I agree that Campus Info uses this information to contact me about my study plans (Moroccan law 09-08). I can ask for its deletion at any time.',
  'rappel.politique': 'Privacy policy',
  'rappel.envoyer': 'Send my request',
  'rappel.merci': 'Thank you! Your request is recorded: an advisor will contact you.',
  'rappel.erreur': 'Your request could not be sent. Check the fields and try again.',
  'rappel.creneau': 'This slot is no longer available: please choose another time.',
  'pied.slogan': 'Student orientation and support.',
  'pied.contact': 'Contact',
  'pied.legal': 'Legal information',
  'pied.confidentialite': 'Privacy',
  'pied.droits': 'All rights reserved.',
  'confidentialite.titre': 'Privacy policy',
};

const ar: Dictionnaire = {
  'nav.accueil': 'الرئيسية',
  'nav.destinations': 'الوجهات',
  'nav.rappel': 'اطلب مكالمة',
  'nav.connexion': 'تسجيل الدخول',
  'nav.inscription': 'إنشاء حساب',
  'nav.langue': 'اللغة',
  'hero.titre': 'ادرس في الخارج بمرافقة خطوة بخطوة',
  'hero.sousTitre':
    'ترافقك Campus Info من التوجيه حتى وصولك: اختيار البرنامج، الملف، طلبات الترشح، التأشيرة والسكن.',
  'hero.cta': 'اطلب مكالمة مجانية',
  'hero.cta2': 'إنشاء حسابي',
  'etapes.titre': 'كيف يعمل',
  'destinations.titre': 'وجهاتنا',
  'destinations.aucune': 'سيتم نشر الوجهات قريباً.',
  'destinations.voir': 'عرض الوجهة',
  'destination.universites': 'الجامعات',
  'destination.programmes': 'البرامج',
  'destination.documents': 'الوثائق المطلوبة',
  'destination.obligatoire': 'إلزامية',
  'destination.facultatif': 'اختيارية',
  'destination.aucun': 'لا توجد معلومات حالياً.',
  'destination.retour': 'كل الوجهات',
  'chiffres.accompagnes': 'طالباً تمت مرافقتهم',
  'chiffres.visas': 'تأشيرة تم الحصول عليها',
  'chiffres.universites': 'جامعة شريكة',
  'temoignages.titre': 'وثقوا بنا',
  'rappel.titre': 'لنتحدث عن مشروعك',
  'rappel.intro': 'اترك بياناتك: سيتصل بك مستشار في الوقت الذي تختاره.',
  'rappel.nom': 'الاسم الكامل',
  'rappel.telephone': 'الهاتف',
  'rappel.email': 'البريد الإلكتروني (اختياري)',
  'rappel.date': 'التاريخ والوقت المفضلان',
  'rappel.canal': 'كيف تفضل أن نتواصل معك؟',
  'rappel.canal.AGENCE': 'في الوكالة',
  'rappel.canal.TELEPHONE': 'عبر الهاتف',
  'rappel.canal.VISIO': 'عبر مكالمة فيديو',
  'rappel.consentement':
    'أوافق على أن تستعمل Campus Info هذه المعلومات للتواصل معي بخصوص مشروعي الدراسي (القانون 09-08). يمكنني طلب حذفها في أي وقت.',
  'rappel.politique': 'سياسة الخصوصية',
  'rappel.envoyer': 'إرسال طلبي',
  'rappel.merci': 'شكراً! تم تسجيل طلبك: سيتصل بك مستشار.',
  'rappel.erreur': 'تعذر إرسال طلبك. تحقق من الحقول ثم أعد المحاولة.',
  'rappel.creneau': 'هذا الموعد لم يعد متاحاً: اختر وقتاً آخر.',
  'pied.slogan': 'التوجيه ومرافقة الطلبة.',
  'pied.contact': 'الاتصال',
  'pied.legal': 'معلومات قانونية',
  'pied.confidentialite': 'الخصوصية',
  'pied.droits': 'جميع الحقوق محفوظة.',
  'confidentialite.titre': 'سياسة الخصوصية',
};

export const DICTIONNAIRES: Record<Langue, Dictionnaire> = { fr, en, ar };

export const estLangue = (valeur: string | undefined): valeur is Langue =>
  !!valeur && (LANGUES as readonly string[]).includes(valeur);

/** Langue demandée si elle est ouverte au public, sinon la langue par défaut. */
export const langueDisponible = (valeur: string | undefined): Langue =>
  estLangue(valeur) && LANGUES_OUVERTES.includes(valeur) ? valeur : LANGUE_PAR_DEFAUT;

export const traduire = (langue: Langue, cle: keyof Dictionnaire): string =>
  DICTIONNAIRES[langue][cle];
