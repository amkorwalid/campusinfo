// Parcours de bout en bout dans un vrai navigateur (Chrome installé), sur l'environnement de démo.
// Hors de `pnpm test` : il faut api, web et la base seedée en marche.
//   E2E_WEB=http://localhost:3000 E2E_PASSWORD=<SEED_PASSWORD> pnpm --filter @campusinfo/web e2e
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const WEB = process.env.E2E_WEB ?? 'http://localhost:3000';
const MOT_DE_PASSE = process.env.E2E_PASSWORD ?? 'Demo-CampusInfo-2026';
const CHEMINS_CHROME = [
  process.env.E2E_CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const executablePath = CHEMINS_CHROME.find((c) => existsSync(c));
assert.ok(executablePath, 'Aucun Chrome trouvé : définir E2E_CHROME');

const navigateur = await chromium.launch({ executablePath, headless: true });
const erreursConsole = [];
let etape = '';
const ok = (message) => process.stdout.write(`✓ ${message}\n`);

const nouveauContexte = async (options = {}) => {
  const contexte = await navigateur.newContext({ locale: 'fr-FR', ...options });
  const page = await contexte.newPage();
  page.on('pageerror', (e) => erreursConsole.push(`${etape}: ${e.message}`));
  page.on('console', (m) => {
    // Les 4xx attendus (ex. « pas encore de bilan » : 404) ne sont pas des erreurs de la page.
    if (m.type() === 'error' && !/status of 4\d\d/.test(m.text()))
      erreursConsole.push(`${etape}: ${m.text()}`);
  });
  return { contexte, page };
};

const connecter = async (page, email) => {
  etape = `connexion ${email}`;
  await page.goto(`${WEB}/connexion`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: /se connecter/i }).click();
};

/** Ouvre une page de l'espace et vérifie son titre, sans message d'erreur affiché. */
const visiter = async (page, chemin, titre) => {
  etape = chemin;
  await page.goto(`${WEB}${chemin}`);
  await page.getByRole('heading', { level: 1, name: titre }).waitFor({ timeout: 15000 });
  await page.waitForLoadState('networkidle');
  const alertes = (await page.getByRole('alert').allTextContents()).filter((t) => t.trim());
  assert.deepEqual(alertes, [], `${chemin} affiche une erreur : ${alertes.join(' | ')}`);
};

try {
  // ---------- Visiteur (site public) ----------
  {
    const { contexte, page } = await nouveauContexte();
    etape = 'site public';
    await page.goto(`${WEB}/`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert.match(await page.title(), /Campus Info/);
    assert.equal(await page.locator('html').getAttribute('lang'), 'fr');
    await page.getByRole('heading', { level: 2, name: 'Nos destinations' }).waitFor();
    await page.getByRole('heading', { level: 2, name: 'Comment ça marche' }).waitFor();
    ok('visiteur : la page d’accueil affiche titre, étapes et destinations');

    etape = 'page destination';
    await page
      .getByRole('link', { name: /Voir la destination/ })
      .first()
      .click();
    await page.getByRole('heading', { level: 2, name: 'Universités' }).waitFor();
    ok('visiteur : une page par destination, alimentée par le catalogue');

    etape = 'formulaire de rappel';
    await page.goto(`${WEB}/#rappel`);
    await page.getByLabel('Nom et prénom').fill('Visiteur E2E');
    await page.getByLabel('Téléphone').fill('+212 600 00 00 00');
    const date = new Date(Date.now() + 5 * 86_400_000);
    date.setHours(10, 0, 0, 0);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
    await page.getByLabel('Date et heure souhaitées').fill(local);
    await page.getByRole('button', { name: 'Envoyer ma demande' }).click();
    // Sans consentement, le navigateur bloque l'envoi : aucun message de succès.
    assert.equal(await page.getByText('Merci ! Votre demande est enregistrée').count(), 0);
    await page.getByLabel(/J’accepte que Campus Info/).check();
    await page.getByRole('button', { name: 'Envoyer ma demande' }).click();
    await page.getByText('Merci ! Votre demande est enregistrée').waitFor({ timeout: 10000 });
    ok('visiteur : le rappel exige le consentement puis est enregistré');

    etape = 'confidentialité';
    await page.goto(`${WEB}/confidentialite`);
    await page.getByRole('heading', { level: 2, name: 'Politique de confidentialité' }).waitFor();
    for (const chemin of ['/robots.txt', '/sitemap.xml']) {
      const r = await page.request.get(`${WEB}${chemin}`);
      assert.equal(r.status(), 200, chemin);
    }
    ok('visiteur : politique de confidentialité, robots.txt et plan du site');

    etape = 'espaces protégés';
    await page.goto(`${WEB}/etudiant`);
    await page.waitForURL(`${WEB}/connexion`, { timeout: 10000 });
    ok('visiteur : un espace protégé renvoie vers la connexion');
    await contexte.close();
  }

  // ---------- Étudiant ----------
  {
    const { contexte, page } = await nouveauContexte();
    await connecter(page, 'etudiant01@example.test');
    await page.waitForURL(`${WEB}/etudiant`, { timeout: 15000 });
    await page.getByRole('heading', { level: 1, name: 'Mon tableau de bord' }).waitFor();
    ok('étudiant : la connexion mène au tableau de bord');
    assert.equal(
      await page.getByRole('button', { name: 'Menu' }).isVisible(),
      false,
      'le bouton Menu ne doit apparaître que sur téléphone',
    );
    assert.equal(
      await page.getByRole('navigation', { name: 'Navigation principale' }).isVisible(),
      true,
    );

    for (const [chemin, titre] of [
      ['/etudiant/bilan', 'Bilan d’orientation'],
      ['/etudiant/documents', 'Mes documents'],
      ['/etudiant/candidatures', 'Mes candidatures'],
      ['/etudiant/visa', 'Mon visa'],
      ['/etudiant/logement', 'Logement et accueil'],
      ['/etudiant/rendez-vous', 'Mes rendez-vous'],
      ['/etudiant/factures', 'Mes factures'],
      ['/etudiant/messages', 'Messages'],
      ['/notifications', 'Notifications'],
    ]) {
      await visiter(page, chemin, titre);
    }
    ok('étudiant : les 9 écrans s’ouvrent sans erreur');

    // Messagerie : l'étudiant écrit, le message apparaît dans le fil.
    await visiter(page, '/etudiant/messages', 'Messages');
    const texte = `Bonjour, test E2E ${Date.now()}`;
    await page.getByLabel('Votre message').fill(texte);
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await page
      .getByRole('log', { name: 'Messages du dossier' })
      .getByText(texte)
      .waitFor({ timeout: 10000 });
    ok('étudiant : un message envoyé apparaît dans le fil');

    // Un étudiant ne voit pas les espaces des autres rôles : il est renvoyé chez lui.
    etape = 'garde de rôle';
    await page.goto(`${WEB}/admin`);
    await page.waitForURL(`${WEB}/etudiant`, { timeout: 10000 });
    ok('étudiant : /admin le renvoie vers son espace');

    // Téléphone : le menu se replie derrière un bouton.
    const mobile = await contexte.newPage();
    await mobile.setViewportSize({ width: 375, height: 700 });
    await mobile.goto(`${WEB}/etudiant`);
    await mobile.getByRole('heading', { level: 1, name: 'Mon tableau de bord' }).waitFor();
    const menu = mobile.getByRole('button', { name: 'Menu' });
    await menu.waitFor();
    assert.equal(
      await mobile.getByRole('navigation', { name: 'Navigation principale' }).isVisible(),
      false,
    );
    await menu.click();
    assert.equal(
      await mobile.getByRole('navigation', { name: 'Navigation principale' }).isVisible(),
      true,
    );
    const largeur = await mobile.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(largeur <= 376, `débordement horizontal sur téléphone : ${largeur}px`);
    ok('étudiant : menu repliable et sans défilement horizontal sur téléphone');

    // Clavier : le lien d'évitement est le premier élément atteint.
    await page.goto(`${WEB}/etudiant`);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.keyboard.press('Tab');
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent),
      'Aller au contenu',
    );
    ok('accessibilité : lien « Aller au contenu » au clavier');

    await contexte.close();
  }

  // ---------- Conseiller ----------
  {
    const { contexte, page } = await nouveauContexte();
    await connecter(page, 'conseiller1@example.test');
    await page.waitForURL(`${WEB}/conseiller`, { timeout: 15000 });
    await page.getByRole('heading', { level: 1, name: 'Mes dossiers' }).waitFor();
    await page
      .getByRole('table', { name: 'Dossiers' })
      .or(page.getByRole('region', { name: 'Dossiers' }))
      .first()
      .waitFor();
    const lignes = await page.locator('tbody tr').count();
    assert.ok(lignes > 0, 'aucun dossier listé');
    ok(`conseiller : ${lignes} dossier(s) listé(s)`);

    await visiter(page, '/conseiller/rendez-vous', 'Rendez-vous');
    await visiter(page, '/conseiller/taches', 'Mes tâches');

    etape = 'fiche dossier';
    await page.goto(`${WEB}/conseiller`);
    await page.locator('tbody tr a').first().click();
    await page.getByRole('tablist', { name: 'Sections du dossier' }).waitFor({ timeout: 15000 });
    for (const onglet of [
      'Bilan',
      'Documents',
      'Candidatures',
      'Visa',
      'Logement et accueil',
      'Factures',
      'Messages',
      'Tâches',
      'Statut',
    ]) {
      etape = `onglet ${onglet}`;
      await page.getByRole('tab', { name: onglet }).click();
      await page.waitForLoadState('networkidle');
      const alertes = (await page.getByRole('alert').allTextContents()).filter((t) => t.trim());
      assert.deepEqual(alertes, [], `onglet ${onglet} : ${alertes.join(' | ')}`);
    }
    ok('conseiller : les 9 onglets de la fiche dossier s’ouvrent sans erreur');

    // Tâche : création puis terminaison depuis la fiche.
    await page.getByRole('tab', { name: 'Tâches' }).click();
    const titre = `Tâche E2E ${Date.now()}`;
    await page.getByLabel('Titre').fill(titre);
    await page.getByRole('button', { name: 'Ajouter' }).click();
    await page.getByText(titre).waitFor({ timeout: 10000 });
    ok('conseiller : une tâche créée apparaît dans le dossier');

    // Le conseiller n'a pas accès à l'administration.
    etape = 'garde admin';
    await page.goto(`${WEB}/admin/audit`);
    await page.waitForURL(`${WEB}/conseiller`, { timeout: 10000 });
    ok('conseiller : /admin/audit le renvoie vers son espace');
    await contexte.close();
  }

  // ---------- Administrateur ----------
  {
    const { contexte, page } = await nouveauContexte();
    await connecter(page, 'admin@example.test');
    await page.waitForURL(`${WEB}/admin`, { timeout: 15000 });
    await page.getByRole('heading', { level: 1, name: 'Pilotage' }).waitFor();
    await page.getByRole('heading', { name: 'Dossiers par statut' }).waitFor();
    for (const [chemin, titre] of [
      ['/admin/dossiers', 'Tous les dossiers'],
      ['/admin/utilisateurs', 'Utilisateurs'],
      ['/admin/catalogue', 'Catalogue'],
      ['/admin/tarifs', 'Tarifs et factures'],
      ['/admin/site', 'Contenu du site'],
      ['/admin/audit', 'Journal d’audit'],
      ['/admin/jobs', 'Envois en échec'],
    ]) {
      await visiter(page, chemin, titre);
    }
    ok('administrateur : pilotage et 7 écrans de gestion sans erreur');

    // Désactivation d'un compte puis réactivation, depuis l'écran Utilisateurs.
    etape = 'utilisateurs';
    await page.goto(`${WEB}/admin/utilisateurs`);
    const ligne = page.locator('tbody tr', { hasText: 'etudiant10@example.test' });
    await ligne.waitFor();
    page.once('dialog', (d) => d.accept());
    await ligne.getByRole('button', { name: 'Désactiver' }).click();
    await ligne.getByText('Désactivé').waitFor({ timeout: 10000 });
    await ligne.getByRole('button', { name: 'Réactiver' }).click();
    await ligne.getByText('Actif').waitFor({ timeout: 10000 });
    ok('administrateur : désactivation puis réactivation d’un compte');

    // Le changement apparaît dans le journal d'audit.
    etape = 'audit';
    await page.goto(`${WEB}/admin/audit`);
    await page.getByRole('cell', { name: 'Compte réactivé' }).first().waitFor({ timeout: 10000 });
    ok('administrateur : l’action est tracée dans le journal d’audit');
    await contexte.close();
  }

  assert.deepEqual(
    erreursConsole,
    [],
    `Erreurs dans la console du navigateur :\n${erreursConsole.join('\n')}`,
  );
  ok('aucune erreur dans la console du navigateur');
} catch (erreur) {
  console.error(`✗ Échec à l'étape « ${etape} »`);
  throw erreur;
} finally {
  await navigateur.close();
}
