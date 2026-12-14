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
