import type { JobWhatsapp } from '@campusinfo/shared';

export interface ConfigWhatsapp {
  active: boolean;
  apiUrl?: string;
  jeton?: string;
  numeroId?: string;
}

/**
 * Envoie un message par l'API WhatsApp Business (Cloud API). Désactivé par défaut (WHATSAPP_ACTIVE) :
 * le job se termine sans rien envoyer. Une réponse d'erreur fait échouer le job pour qu'il soit retenté ;
 * le message d'erreur ne contient jamais le numéro ni le texte.
 */
export const envoyerWhatsapp = async (
  config: ConfigWhatsapp,
  job: JobWhatsapp,
  appeler: typeof fetch = fetch,
): Promise<'envoye' | 'desactive'> => {
  if (!config.active) return 'desactive';
  if (!config.apiUrl || !config.jeton || !config.numeroId) {
    throw new Error(
      'WhatsApp activé mais WHATSAPP_API_URL, WHATSAPP_TOKEN ou WHATSAPP_PHONE_ID manque',
    );
  }
  const reponse = await appeler(`${config.apiUrl}/${config.numeroId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.jeton}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: job.destinataire.replace(/[^\d]/g, ''),
      type: 'text',
      text: { body: job.texte },
    }),
  });
  if (!reponse.ok) throw new Error(`WhatsApp a répondu ${reponse.status}`);
  return 'envoye';
};
