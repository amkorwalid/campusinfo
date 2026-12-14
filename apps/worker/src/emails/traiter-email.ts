import type { JobEmail } from '@campusinfo/shared';
import type { Transporter } from 'nodemailer';

export interface Expediteur {
  transport: Pick<Transporter, 'sendMail'>;
  from: string;
}

/**
 * Envoie un email. Une erreur fait échouer le job : BullMQ le retente selon OPTIONS_JOB_PAR_DEFAUT.
 * Rien n'est journalisé ici : l'adresse et le contenu sont des données personnelles.
 */
export const traiterEmail = async (
  { transport, from }: Expediteur,
  job: JobEmail,
): Promise<void> => {
  await transport.sendMail({ from, to: job.destinataire, subject: job.sujet, text: job.texte });
};
