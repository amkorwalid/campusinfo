# Revue de sécurité — Campus Info

Revue réalisée sur le code de la version 1 (phases 0 à 9). Elle consigne ce qui est **vérifié et testé**
et ce qui reste **à décider ou à faire par l'agence / l'hébergeur**. Elle est à refaire avant la mise en
production et à chaque changement important.

## 1. Autorisations

| Contrôle | Mécanisme | Vérifié par |
| --- | --- | --- |
| Sécurisé par défaut | `AuthentificationGuard` et `RolesGuard` globaux ; une route ouverte porte `@Public()` | `apps/api/test/acces.test.ts` |
| Accès au dossier | `AccesDossierGuard` sur toute route `:dossierId` (404 inconnu, 403 refusé) ; listes filtrées par rôle | tests d'accès de chaque module |
| Rôles | `@Roles()` ; l'administrateur passe les routes conseiller | tests par module (403 pour le mauvais rôle) |
| Désactivation d'un compte | sessions révoquées, connexion refusée, auto-désactivation interdite | `test/utilisateurs.test.ts` |
| Exports et journal | réservés à l'administrateur, chaque export est lui-même journalisé | `test/pilotage.test.ts` |
| Site public | lecture ouverte, écriture administrateur ; témoignage publié seulement avec accord (CHECK en base) | `test/site.test.ts` |

## 2. Session et mots de passe

- JWT d'accès de 15 min, jeton de rafraîchissement de 14 jours tourné à chaque usage ; un rejeu révoque
  toute la famille. Cookies `httpOnly`, `SameSite=Strict`, posés par l'API ; le web ne les lit jamais.
- Limite de tentatives de connexion (réponse 429) ; messages identiques pour compte inconnu ou mauvais mot de passe.
- Jetons d'activation / réinitialisation / invitation : usage unique, seule l'empreinte SHA-256 est en base,
  lien en fragment d'URL (`#jeton=`) pour ne pas figurer dans les journaux du serveur.
- **À faire en production** : `NODE_ENV=production` (les cookies de session reçoivent alors l'attribut `Secure` : le site doit être servi en HTTPS), `JWT_SECRET` long et aléatoire propre à
  l'environnement, mot de passe du seed **jamais** utilisé (le seed ne doit pas être lancé en production).

## 3. Envoi de fichiers

- Taille limitée (`TAILLE_MAX_DOCUMENT_OCTETS`), un fichier par requête.
- Type réel lu dans les premiers octets du fichier (signature), jamais dans le nom ni le `Content-Type`
  envoyé par le client (`apps/api/src/stockage/type-fichier.ts`).
- On enregistre une **clé de stockage**, jamais une URL ; les liens de consultation sont signés pour 5 minutes
  et chaque consultation est journalisée.
- Le stockage S3 n'est pas exposé publiquement : seuls les liens signés donnent accès.

## 4. Injections et entrées

- Prisma (requêtes paramétrées) ; les rares `$queryRaw` utilisent des gabarits étiquetés (valeurs liées, jamais concaténées).
- Tous les corps de requête passent par `valider(schemaZod, corps)` ; la réponse 400 nomme les champs, jamais les valeurs.
- Exports CSV : les cellules commençant par `=`, `+`, `-`, `@`, tabulation ou retour chariot sont neutralisées
  (injection de formules dans Excel) — `apps/api/src/audit/csv.test.ts`.
- React échappe les sorties ; le seul `dangerouslySetInnerHTML` est le JSON-LD du site public, dont le `<` est échappé.
- CORS limité à `WEB_URL` avec cookies ; `SameSite=Strict` protège des requêtes intersites.

## 5. En-têtes HTTP

Posés par l'API (toutes les réponses JSON) et par Next.js (toutes les pages) : `X-Content-Type-Options: nosniff`,
`X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictive,
`Cross-Origin-Opener-Policy: same-origin`, `Strict-Transport-Security` (production seulement), ainsi que
`Cache-Control: no-store` sur l'API et une `Content-Security-Policy` stricte (`default-src 'none'; frame-ancestors 'none'`).
Les pages web ont une CSP limitée à `frame-ancestors`, `base-uri` et `form-action`.
`X-Powered-By` est supprimé. Tests : `apps/api/test/entetes.test.ts`.

**À faire au niveau du reverse proxy** : TLS (certificat valide, redirection HTTP→HTTPS), `API_TRUST_PROXY`
réglé sur le nombre de proxys, limite de taille de corps, compression. La CSP des pages web (scripts Next.js
avec nonce) est un durcissement à étudier après la recette : elle impose un rendu dynamique de toutes les pages.

## 6. Dépendances

`pnpm audit --prod` à chaque livraison. Résultat à la date de cette revue : une seule alerte (`effect` ≤ 3.22.0,
ReDoS, dépendance transitive de l'outil en ligne de commande Prisma, absente du chemin d'exécution des requêtes) ;
corrigée par une surcharge de version (`pnpm.overrides`) quand un correctif est publié. Versions épinglées
(pas de `^`), mises à jour revues une par une.

## 7. Données personnelles (loi 09-08)

- Jamais dans les logs : les journaux applicatifs identifient par `id` interne, jamais par nom, email, téléphone ou contenu.
- Consentement horodaté (inscription, demande de rappel). Politique de confidentialité publiée (`/confidentialite`),
  **à valider par l'agence**.
- Journal d'audit des actions sensibles (consultation de document, paiement, désactivation, export).
- Chiffrement des sauvegardes (voir `docs/EXPLOITATION.md`).

## 8. Points ouverts (décisions de l'agence)

- Hébergement : au Maroc, ou à l'étranger après autorisation de la CNDP.
- Déclaration CNDP du traitement, mention de la raison sociale et du numéro dans la politique de confidentialité.
- Durées de conservation précises (dossiers clos, demandes de rappel sans suite).
- Authentification à deux facteurs pour l'administrateur : recommandée avant l'ouverture, non incluse en V1.
