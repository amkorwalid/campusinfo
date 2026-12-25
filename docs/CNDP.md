# Dossier CNDP — projet de description du traitement (loi 09-08)

**Brouillon préparé à partir du fonctionnement réel de l'application, à relire et à compléter par l'agence
(et un juriste) avant tout dépôt.** Les crochets `[ … ]` sont des informations que seule l'agence détient.

## Responsable du traitement
[Raison sociale, forme juridique, adresse, ICE/RC, représentant légal, contact du référent données personnelles].

## Finalités
1. Orientation et accompagnement des étudiants (bilan, choix de programmes, candidatures, visa, logement, accueil).
2. Gestion administrative et comptable (factures, enregistrement des paiements reçus en espèces ou par virement).
3. Communication avec les personnes concernées (messagerie, emails, WhatsApp si activé, rendez-vous, rappels).
4. Demandes de rappel formulées sur le site public.
5. Sécurité et traçabilité (journal d'audit).

## Catégories de personnes et de données
| Personnes | Données |
| --- | --- |
| Étudiants | identité, email, téléphone, bilan d'orientation, documents (passeport, diplômes, relevés…), candidatures, visa, logement, factures et paiements, messages |
| Visiteurs du site | nom, téléphone, email facultatif, créneau souhaité, date du consentement |
| Personnel (conseillers, administrateur) | identité, email, rôle, journal de leurs actions |
| Témoins publiés | prénom, destination, texte, date de l'accord écrit |

Aucune donnée sensible au sens de la loi n'est demandée par l'application ; **à confirmer** pour les documents
joints (un diplôme ou un passeport peut contenir des mentions que l'étudiant choisit de fournir).

## Fondement et consentement
Consentement horodaté à l'inscription et à la demande de rappel ; exécution du contrat d'accompagnement ensuite.

## Destinataires
L'étudiant, son conseiller assigné et l'administrateur. Sous-traitants techniques : [hébergeur], [fournisseur
d'emails], [fournisseur WhatsApp si activé]. Aucune vente ni cession à des tiers.
Transmission aux universités et aux autorités consulaires **à la demande de l'étudiant**, au titre des candidatures et du visa.

## Transferts hors du Maroc
[Selon l'hébergement retenu : si les serveurs ou un sous-traitant sont à l'étranger, une autorisation de transfert
est à demander à la CNDP.] Les candidatures vers des universités étrangères sont des transferts demandés par la personne.

## Durées de conservation (proposition à valider)
- Dossier actif : durée de l'accompagnement.
- Dossier clos : [x] ans (obligations comptables : [10] ans pour les factures).
- Demande de rappel sans suite : [6] mois, ou suppression sur demande.
- Journal d'audit : [x] ans.

## Mesures de sécurité (état réel, voir `docs/SECURITE.md`)
Contrôle d'accès par rôle et par dossier testé ; sessions courtes et cookies protégés ; fichiers sous clés de
stockage avec liens signés de 5 minutes ; journal d'audit ; aucune donnée personnelle dans les logs ; en-têtes HTTP de
sécurité ; sauvegardes chiffrées hors site ; HTTPS imposé en production.

## Droits des personnes
Accès, rectification, opposition, suppression : par email à [adresse du référent], réponse sous [x] jours.
L'administrateur dispose des écrans pour corriger les données ; **la suppression complète d'un compte est une
procédure manuelle de l'administrateur technique** (à outiller si les demandes deviennent fréquentes).

## Pièces à joindre au dépôt
Formulaire CNDP rempli, ce descriptif, la politique de confidentialité publiée, la liste des sous-traitants.
