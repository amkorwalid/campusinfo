workspace "Plateforme Campus Info" "Architecture C4, version 2.1 : alignée sur les diagrammes UML v2.1 et les maquettes. Pas de paiement en ligne." {

    model {
        # ---------- Personnes ----------
        visiteur = person "Visiteur" "Internaute non connecté : consulte le site, demande un rendez-vous, crée un compte."
        etudiant = person "Étudiant" "Suit son dossier en ligne : bilan, documents, candidatures, visa, logement, factures."
        conseiller = person "Conseiller" "Membre de l'agence : gère les dossiers qui lui sont assignés, valide les documents, dépose les candidatures."
        admin = person "Administrateur" "Direction de l'agence : utilisateurs, assignation des dossiers, catalogue, tarifs, contenu du site, pilotage."

        # ---------- Systèmes externes ----------
        email = softwareSystem "Service email transactionnel" "Envoie les emails : activation, notifications, reçus." "Externe"
        whatsapp = softwareSystem "WhatsApp Business API" "Envoie les notifications WhatsApp aux étudiants." "Externe"
        universites = softwareSystem "Portails des universités" "Portails d'admission des établissements. Utilisés à la main par les conseillers en phase 1, sans intégration." "Externe,Manuel"

        # ---------- Le système ----------
        campus = softwareSystem "Plateforme Campus Info" "Site public, espace étudiant et back-office de l'agence : suivi du dossier de l'orientation jusqu'au départ." {

            web = container "Application web" "Site public, espace étudiant et back-office conseiller / administrateur. Routes protégées par rôle, rendu côté serveur." "Next.js (React)" "Web"

            api = container "API" "Logique métier, workflow du dossier et contrôle d'accès." "NestJS (Node.js), REST / JSON" {
                group "Accès" {
                    controleurs = component "Contrôleurs REST" "Points d'entrée HTTP, validation des requêtes." "NestJS controllers"
                    authentification = component "Authentification" "Inscription, activation du compte, connexion, jetons JWT et rafraîchissement." "Module NestJS"
                    autorisation = component "Autorisation" "Rôles et accès au dossier : conseiller assigné, administrateur ou étudiant propriétaire." "Guards NestJS"
                }
                group "Cœur du dossier" {
                    dossiers = component "Dossiers et workflow" "Machine à états StatutDossier, historique des statuts, assignation au conseiller." "Module NestJS"
                    catalogue = component "Catalogue" "Pays, universités, programmes et documents requis par destination." "Module NestJS"
                    documents = component "Documents" "Envoi, versions, validation ou refus avec motif, URL signées." "Module NestJS"
                    candidatures = component "Candidatures et visa" "Candidatures, réponses, choix de l'offre, procédure visa, logement et accueil aéroport." "Module NestJS"
                }
                group "Relation étudiant" {
                    facturation = component "Facturation" "Factures, enregistrement des paiements reçus à l'agence ou par virement, reçus PDF. Aucune passerelle de paiement." "Module NestJS"
                    messagerie = component "Messagerie" "Messages rattachés au dossier." "Module NestJS"
                    agenda = component "Rendez-vous et tâches" "Rendez-vous étudiants et prospects, tâches et rappels des conseillers." "Module NestJS"
                    notifications = component "Notifications" "Notifications dans l'application. Place les envois email et WhatsApp dans la file de jobs." "Module NestJS"
                }
                group "Administration" {
                    contenu = component "Contenu du site" "Pages, destinations et témoignages publiés sur le site." "Module NestJS"
                    statistiques = component "Statistiques" "Indicateurs de pilotage." "Module NestJS"
                    audit = component "Journal d'audit" "Enregistre les actions sensibles : consultation de documents, décisions, paiements." "Module NestJS"
                }
            }

            worker = container "Worker" "Exécute les tâches en arrière-plan : emails, WhatsApp, reçus PDF, relances." "Node.js, BullMQ"
            jobs = container "File de jobs" "Tâches en attente, avec nouvelles tentatives en cas d'échec." "Redis" "File"
            bdd = container "Base de données" "Utilisateurs, dossiers, historique, métadonnées des documents, candidatures, factures, messages, audit." "PostgreSQL" "BDD"
            stockage = container "Stockage de documents" "Fichiers privés et chiffrés : passeports, relevés, reçus. Accès par URL signée de courte durée." "Stockage objet compatible S3" "Stockage"
        }

        # ---------- Relations : personnes ----------
        visiteur -> web "Consulte le site, demande un rendez-vous, crée un compte" "HTTPS"
        etudiant -> web "Suit son dossier, envoie ses documents, consulte ses factures" "HTTPS"
        conseiller -> web "Gère ses dossiers, valide les documents" "HTTPS"
        admin -> web "Assigne les dossiers, gère catalogue, tarifs et contenu, enregistre les paiements reçus" "HTTPS"
        conseiller -> universites "Dépose les candidatures et suit les réponses" "Manuel"
        email -> etudiant "Envoie activation, notifications et reçus"
        whatsapp -> etudiant "Envoie les notifications"

        # ---------- Relations : conteneurs ----------
        web -> controleurs "Appelle" "HTTPS / JSON"
        web -> stockage "Affiche les fichiers par URL signée" "HTTPS"
        api -> bdd "Lit et écrit ; chaque module possède ses tables" "SQL"
        worker -> jobs "Prend les jobs" "Redis"
        worker -> bdd "Lit les données à envoyer, met à jour les statuts" "SQL"
        worker -> stockage "Dépose les reçus PDF" "HTTPS, API S3"
        worker -> email "Envoie les emails" "HTTPS"
        worker -> whatsapp "Envoie les messages" "HTTPS"

        # ---------- Relations : composants ----------
        controleurs -> autorisation "Vérifie les droits de chaque requête"
        controleurs -> authentification "Délègue"
        controleurs -> dossiers "Délègue"
        controleurs -> catalogue "Délègue"
        controleurs -> documents "Délègue"
        controleurs -> candidatures "Délègue"
        controleurs -> facturation "Délègue"
        controleurs -> messagerie "Délègue"
        controleurs -> agenda "Délègue"
        controleurs -> contenu "Délègue"
        controleurs -> statistiques "Délègue"

        documents -> catalogue "Lit les documents requis de la destination"
        documents -> dossiers "Fait avancer le statut quand tout est validé"
        candidatures -> dossiers "Fait avancer le statut : réponses, offre, visa"
        facturation -> dossiers "Fait avancer le statut quand l'acompte est entièrement reçu"
        authentification -> dossiers "Crée le dossier PROSPECT à l'inscription"

        dossiers -> notifications "Changement de statut"
        documents -> notifications "Document validé ou refusé"
        candidatures -> notifications "Candidature mise à jour"
        messagerie -> notifications "Nouveau message"
        authentification -> notifications "Email d'activation"

        dossiers -> audit "Journalise"
        documents -> audit "Journalise consultations et décisions"
        facturation -> audit "Journalise les paiements enregistrés"

        documents -> stockage "Stocke les fichiers, génère les URL signées" "HTTPS, API S3"
        notifications -> jobs "Place les envois email et WhatsApp" "Redis"
        facturation -> jobs "Place la génération du reçu PDF" "Redis"

        # ---------- Déploiement : production ----------
        production = deploymentEnvironment "Production" {
            navigateur = deploymentNode "Poste de l'utilisateur" "Ordinateur ou téléphone" "Navigateur web" {
                navInfra = infrastructureNode "Navigateur" "Affiche les pages et télécharge les fichiers par URL signée." "Chrome, Safari, Firefox"
            }
            hebergeur = deploymentNode "Hébergeur" "Au Maroc, ou à l'étranger après autorisation de la CNDP (loi 09-08)." "Fournisseur à choisir" {
                serveur = deploymentNode "Serveur applicatif" "" "VPS Linux, Docker Compose" {
                    proxy = infrastructureNode "Nginx" "Reverse proxy et TLS." "Nginx, Let's Encrypt"
                    deploymentNode "Conteneur web" "" "Docker" {
                        webProd = containerInstance web
                    }
                    deploymentNode "Conteneur API" "" "Docker" {
                        apiProd = containerInstance api
                    }
                    deploymentNode "Conteneur worker" "" "Docker" {
                        workerProd = containerInstance worker
                    }
                    deploymentNode "Conteneur Redis" "" "Docker" {
                        fileProd = containerInstance jobs
                    }
                }
                deploymentNode "PostgreSQL" "" "PostgreSQL 16 managé, disque chiffré" {
                    bddProd = containerInstance bdd
                }
                deploymentNode "Stockage objet" "" "Compatible S3, privé, chiffré" {
                    stockageProd = containerInstance stockage
                }
                sauvegardes = infrastructureNode "Sauvegardes" "Base et fichiers chaque nuit, copie chiffrée hors site, rétention 30 jours." "Sauvegarde automatisée"
                supervision = infrastructureNode "Supervision" "Logs, disponibilité, alertes d'erreurs." "Outil de monitoring"
            }
            deploymentNode "Services externes" "" "SaaS" {
                deploymentNode "Email transactionnel" "" "SaaS" {
                    softwareSystemInstance email
                }
                deploymentNode "WhatsApp Business" "" "Meta Cloud API" {
                    softwareSystemInstance whatsapp
                }
            }

            navInfra -> proxy "Requêtes" "HTTPS"
            navInfra -> stockageProd "Télécharge par URL signée" "HTTPS"
            proxy -> webProd "Transmet les pages" "HTTP"
            proxy -> apiProd "Transmet /api" "HTTP"
            bddProd -> sauvegardes "Sauvegardée chaque nuit"
            stockageProd -> sauvegardes "Sauvegardé chaque nuit"
            apiProd -> supervision "Logs et erreurs"
            workerProd -> supervision "Logs et erreurs"
        }

        # ---------- Déploiement : recette ----------
        recette = deploymentEnvironment "Recette" {
            deploymentNode "Serveur de recette" "Même configuration que la production, données fictives uniquement." "VPS Linux, Docker Compose" {
                proxyRecette = infrastructureNode "Nginx" "Reverse proxy, TLS, accès protégé par mot de passe." "Nginx"
                deploymentNode "Conteneurs" "" "Docker" {
                    webRecette = containerInstance web
                    apiRecette = containerInstance api
                    workerRecette = containerInstance worker
                    fileRecette = containerInstance jobs
                    bddRecette = containerInstance bdd
                }
            }
            deploymentNode "Stockage objet de recette" "" "Bucket séparé" {
                stockageRecette = containerInstance stockage
            }
            deploymentNode "Services externes en mode test" "" "Sandbox" {
                deploymentNode "Email transactionnel" "" "Sandbox" {
                    softwareSystemInstance email
                }
            }
            proxyRecette -> webRecette "Transmet les pages" "HTTP"
            proxyRecette -> apiRecette "Transmet /api" "HTTP"
        }
    }

    views {
        systemContext campus "Contexte" "Niveau 1 : la plateforme, ses utilisateurs et les systèmes externes." {
            include *
            autolayout lr
        }

        container campus "Conteneurs" "Niveau 2 : applications et magasins de données de la plateforme." {
            include *
            autolayout lr
        }

        component api "Composants" "Niveau 3 : modules de l'API. Tous les modules lisent et écrivent dans PostgreSQL ; ces liens ne sont pas dessinés." {
            include *
            autolayout lr
        }

        dynamic campus "Paiement" "Enregistrement d'un paiement : l'étudiant paie à l'agence ou par virement, l'administrateur l'enregistre." {
            etudiant -> web "Consulte sa facture et le RIB de l'agence"
            admin -> web "Enregistre le virement ou le paiement en espèces reçu"
            web -> api "Envoie le paiement à enregistrer"
            api -> bdd "Paiement, facture PAYEE, dossier vers DOCUMENTS_EN_COLLECTE, audit"
            api -> jobs "Job : reçu PDF et email"
            worker -> jobs "Prend le job"
            worker -> stockage "Dépose le reçu PDF"
            worker -> email "Envoie le reçu"
            email -> etudiant "Reçoit le reçu"
            autolayout lr
        }

        deployment campus production "Production" "Déploiement de production." {
            include *
            autolayout lr
        }

        deployment campus recette "Recette" "Environnement de recette pour les tests de l'agence." {
            include *
            autolayout lr
        }

        styles {
            element "Element" {
                fontSize 22
            }
            element "Person" {
                shape Person
                background #0f1530
                color #ffffff
                stroke #0f1530
            }
            element "Software System" {
                background #1f3bb3
                color #ffffff
                stroke #16288a
            }
            element "Externe" {
                background #8a90a6
                color #ffffff
                stroke #6b7189
            }
            element "Manuel" {
                border dashed
            }
            element "Container" {
                background #3d5bd9
                color #ffffff
                stroke #1f3bb3
            }
            element "Web" {
                shape WebBrowser
            }
            element "BDD" {
                shape Cylinder
            }
            element "File" {
                shape Pipe
            }
            element "Stockage" {
                shape Folder
            }
            element "Component" {
                background #e6ebff
                color #0f1530
                stroke #3d5bd9
            }
            element "Infrastructure Node" {
                background #ffffff
                color #0f1530
                stroke #8a90a6
            }
            element "Deployment Node" {
                color #0f1530
                stroke #8a90a6
            }
            element "Group" {
                color #1f3bb3
                stroke #9aa8e8
            }
            relationship "Relationship" {
                color #5b6385
                dashed false
                thickness 2
                fontSize 20
            }
        }
    }
}
