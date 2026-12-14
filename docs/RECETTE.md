# Cahier de recette — à dérouler par l'agence

Environnement de recette, **données fictives uniquement**. Cocher chaque ligne, noter la date, la personne et
les écarts. La recette est signée quand tous les points « bloquant » sont validés.

| # | Parcours | Attendu | Bloquant | OK |
| --- | --- | --- | --- | --- |
| 1 | Visiteur remplit le formulaire de rappel | Refusé sans consentement ; avec consentement, demande visible côté conseiller | oui | ☐ |
| 2 | Inscription d'un étudiant, activation par email, connexion | Arrive sur son tableau de bord | oui | ☐ |
| 3 | Étudiant remplit le bilan d'orientation | Enregistré, visible du conseiller | oui | ☐ |
| 4 | Étudiant envoie un document (PDF, JPG, PNG) puis un fichier non autorisé | Format réel contrôlé ; fichier trop gros ou faux format refusé avec message clair | oui | ☐ |
| 5 | Conseiller valide / refuse un document (motif obligatoire) | Étudiant notifié (application + email) | oui | ☐ |
| 6 | Conseiller crée et suit des candidatures, change le statut du dossier | Historique des statuts complet ; transitions interdites refusées | oui | ☐ |
| 7 | Suivi du visa, du logement et de l'accueil | Étudiant voit l'avancement | non | ☐ |
| 8 | Administrateur émet une facture, enregistre un paiement (espèces / virement) | Reçu PDF, solde correct, **aucun paiement en ligne** | oui | ☐ |
| 9 | Messagerie entre étudiant et conseiller ; rendez-vous | Messages reçus, rappels envoyés | non | ☐ |
| 10 | Un conseiller ouvre un dossier qui n'est pas le sien | Accès refusé | oui | ☐ |
| 11 | Un étudiant tente d'ouvrir un autre dossier ou `/admin` | Accès refusé / redirection | oui | ☐ |
| 12 | Administrateur désactive un compte | Connexion impossible, sessions coupées, action dans le journal d'audit | oui | ☐ |
| 13 | Exports CSV ouverts dans Excel | Accents corrects, séparateur `;`, montants exacts | non | ☐ |
| 14 | Tableau de pilotage | Chiffres cohérents avec les dossiers et paiements saisis | non | ☐ |
| 15 | Site public : textes, destinations, témoignage sans accord | Textes à jour ; témoignage non publiable sans date d'accord | oui | ☐ |
| 16 | Lecture sur téléphone (étudiant et site public) | Pas de défilement horizontal, menus utilisables | non | ☐ |
| 17 | Restauration d'une sauvegarde (`scripts/test-restauration.sh`) | Effectifs identiques | oui | ☐ |

Le socle de ces parcours est aussi rejoué automatiquement par `pnpm --filter @campusinfo/web e2e`.

## Écarts relevés
| Date | Parcours | Description | Gravité | Corrigé le |
| --- | --- | --- | --- | --- |

## Signature
Recette validée le ………… par ………… (agence) et ………… (équipe technique).
