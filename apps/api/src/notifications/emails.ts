// Textes des emails liés au compte. Les modèles complets (HTML, langues) arrivent en phase 6.
import type { JobEmail } from '@campusinfo/shared';

const SIGNATURE = "\n\nL'équipe Campus Info";

export const emailActivation = (destinataire: string, prenom: string, lien: string): JobEmail => ({
  destinataire,
  sujet: 'Campus Info — activez votre compte',
  texte:
    `Bonjour ${prenom},\n\n` +
    `Votre compte Campus Info est créé. Pour l'activer, ouvrez ce lien puis cliquez sur « Activer mon compte » :\n\n${lien}\n\n` +
    "Ce lien est valable 24 heures et ne sert qu'une fois. Si vous n'avez pas créé de compte, ignorez ce message." +
    SIGNATURE,
});

export const emailReinitialisation = (
  destinataire: string,
  prenom: string,
  lien: string,
): JobEmail => ({
  destinataire,
  sujet: 'Campus Info — choisissez un nouveau mot de passe',
  texte:
    `Bonjour ${prenom},\n\n` +
    `Pour choisir un nouveau mot de passe, ouvrez ce lien :\n\n${lien}\n\n` +
    "Ce lien est valable 1 heure et ne sert qu'une fois. Si vous n'avez rien demandé, ignorez ce message : " +
    'votre mot de passe actuel reste valable.' +
    SIGNATURE,
});

export const emailInvitation = (destinataire: string, prenom: string, lien: string): JobEmail => ({
  destinataire,
  sujet: 'Campus Info — votre compte équipe',
  texte:
    `Bonjour ${prenom},\n\n` +
    `Un compte Campus Info a été créé pour vous par l'administrateur de l'agence. ` +
    `Pour choisir votre mot de passe et l'activer, ouvrez ce lien :\n\n${lien}\n\n` +
    "Ce lien est valable 72 heures et ne sert qu'une fois." +
    SIGNATURE,
});

export const emailNouveauDocument = (
  destinataire: string,
  prenom: string,
  referenceDossier: string,
  lien: string,
): JobEmail => ({
  destinataire,
  sujet: `Campus Info — nouveau document à valider (${referenceDossier})`,
  texte:
    `Bonjour ${prenom},\n\n` +
    `Un étudiant a envoyé un document sur le dossier ${referenceDossier}. Il attend votre validation :\n\n${lien}` +
    SIGNATURE,
});

export const emailDecisionDocument = (
  destinataire: string,
  prenom: string,
  referenceDossier: string,
  decision: { statut: 'VALIDE' | 'REJETE' | 'EN_ATTENTE'; motif?: string | null },
  lien: string,
): JobEmail => {
  const corps =
    decision.statut === 'VALIDE'
      ? 'Un de vos documents a été validé.'
      : decision.statut === 'REJETE'
        ? `Un de vos documents a été refusé.\n\nMotif : ${decision.motif ?? ''}\n\nEnvoyez une nouvelle version depuis votre espace.`
        : 'Votre conseiller vous demande de renvoyer une nouvelle version d’un de vos documents.';
  return {
    destinataire,
    sujet: `Campus Info — votre dossier ${referenceDossier} : document ${
      decision.statut === 'VALIDE'
        ? 'validé'
        : decision.statut === 'REJETE'
          ? 'refusé'
          : 'à renvoyer'
    }`,
    texte: `Bonjour ${prenom},\n\n${corps}\n\nVos documents : ${lien}` + SIGNATURE,
  };
};

/** Mise à jour du dossier (candidature, visa, logement, accueil) : le détail est dans l'espace étudiant. */
export const emailMiseAJourDossier = (
  destinataire: string,
  prenom: string,
  referenceDossier: string,
  message: string,
  lien: string,
): JobEmail => ({
  destinataire,
  sujet: `Campus Info — mise à jour de votre dossier ${referenceDossier}`,
  texte: `Bonjour ${prenom},\n\n${message}\n\nVoir votre dossier : ${lien}` + SIGNATURE,
});
