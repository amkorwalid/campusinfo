import { describe, expect, it, vi } from 'vitest';
import { envoyerWhatsapp } from './envoyer.ts';

const job = { destinataire: '+212 600-000000', texte: 'Bonjour' };
const actif = {
  active: true,
  apiUrl: 'https://graph.example.test/v20.0',
  jeton: 'secret',
  numeroId: '123',
};

describe('envoyerWhatsapp', () => {
  it('ne fait aucun appel réseau quand WhatsApp est désactivé (valeur par défaut)', async () => {
    const appeler = vi.fn();
    expect(await envoyerWhatsapp({ active: false }, job, appeler)).toBe('desactive');
    expect(appeler).not.toHaveBeenCalled();
  });

  it('envoie le message au numéro nettoyé quand WhatsApp est activé', async () => {
    const appeler = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    expect(await envoyerWhatsapp(actif, job, appeler)).toBe('envoye');
    const [url, options] = appeler.mock.calls[0]!;
    expect(url).toBe('https://graph.example.test/v20.0/123/messages');
    expect(JSON.parse(options.body).to).toBe('212600000000');
    expect(options.headers.Authorization).toBe('Bearer secret');
  });

  it('échoue sans révéler le numéro, le texte ni le jeton', async () => {
    const appeler = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    const erreur = await envoyerWhatsapp(actif, job, appeler).catch((e: Error) => e);
    expect((erreur as Error).message).toBe('WhatsApp a répondu 401');
    await expect(envoyerWhatsapp({ ...actif, jeton: undefined }, job, appeler)).rejects.toThrow(
      'manque',
    );
  });
});
