import { describe, expect, it, vi } from 'vitest';
import { traiterEmail } from './traiter-email.ts';

describe('traiterEmail', () => {
  it('envoie le message avec l’expéditeur configuré', async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    await traiterEmail(
      { transport: { sendMail }, from: 'Campus Info <no-reply@campusinfo.test>' },
      { destinataire: 'etudiant@example.test', sujet: 'Bienvenue', texte: 'Bonjour' },
    );
    expect(sendMail).toHaveBeenCalledWith({
      from: 'Campus Info <no-reply@campusinfo.test>',
      to: 'etudiant@example.test',
      subject: 'Bienvenue',
      text: 'Bonjour',
    });
  });

  it('fait échouer le job si le serveur SMTP refuse, pour qu’il soit retenté', async () => {
    const sendMail = vi.fn().mockRejectedValue(new Error('SMTP indisponible'));
    await expect(
      traiterEmail(
        { transport: { sendMail }, from: 'x' },
        { destinataire: 'a@example.test', sujet: 's', texte: 't' },
      ),
    ).rejects.toThrow('SMTP indisponible');
  });
});
