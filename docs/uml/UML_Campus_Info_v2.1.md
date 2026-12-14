# Campus Info — diagrammes UML v2.1

## Diagramme d'activité — parcours global de l'étudiant

- La couleur indique qui agit : étudiant, conseiller, administrateur, système, université (remplace les couloirs).
- Le conseiller propose les programmes, l'étudiant les accepte ou les refuse.
- Acompte reçu avant le travail, solde avant le départ : paiement à l'agence ou par virement, enregistré par l'administrateur, avec relances automatiques.
- Plusieurs candidatures : on attend toutes les réponses (ou la date limite), puis l'étudiant choisit une offre.
- Refus de visa : recours ou nouvelle demande qui reboucle sur la procédure visa.
- Abandon ou annulation possible à toute étape.

```mermaid
flowchart TD
    start(["Début"])
    A["Visiteur : prend contact ou crée un compte"]
    B["Système : crée le dossier — statut PROSPECT"]
    C["Étudiant : remplit le bilan d'orientation"]
    D["Conseiller : analyse le bilan et propose des programmes"]
    E{"Étudiant : accepte les recommandations ?"}
    F["Administrateur : émet la facture d'acompte"]
    G{"Acompte reçu à l'agence ou par virement ?"}
    GP["Administrateur : enregistre le paiement reçu"]
    G2["Système : relances automatiques"]
    H["Conseiller : finalise la liste des programmes cibles"]
    I["Système : génère la checklist des documents requis selon la destination"]
    J["Étudiant : uploade les documents"]
    K{"Conseiller : tous les documents requis validés ?"}
    L["Conseiller : soumet les candidatures"]
    M["Université : répond à chaque candidature"]
    N{"Toutes les réponses reçues ou date limite atteinte ?"}
    O{"Au moins une acceptation ?"}
    P["Étudiant : choisit une offre et la confirme"]
    Q["Conseiller : lance la procédure visa — Campus France si destination France"]
    V{"Visa obtenu ?"}
    W{"Étudiant : recours ou nouvelle demande ?"}
    S["Conseiller : organise le logement et l'accueil aéroport"]
    T{"Solde reçu à l'agence ou par virement ?"}
    TP["Administrateur : enregistre le paiement reçu"]
    T2["Système : relances automatiques"]
    U["Étudiant : départ"]
    REF["Dossier REFUSE"]
    VR["Dossier VISA_REFUSE — clôturé"]
    ANN["Dossier ANNULE"]
    ABN>"À toute étape : l'étudiant abandonne ou l'agence annule"]
    fin(["Fin — dossier archivé"])

    start --> A --> B --> C --> D --> E
    E -->|"Non"| D
    E -->|"Oui"| F --> G
    G -->|"Non"| G2 --> G
    G -->|"Délai dépassé"| ANN
    G -->|"Oui"| GP --> H --> I --> J --> K
    K -->|"Non : motif de rejet"| J
    K -->|"Oui"| L --> M --> N
    N -->|"Non"| M
    N -->|"Oui"| O
    O -->|"Non"| REF
    O -->|"Oui"| P --> Q --> V
    V -->|"Non"| W
    W -->|"Oui"| Q
    W -->|"Non"| VR
    V -->|"Oui"| S --> T
    T -->|"Non"| T2 --> T
    T -->|"Oui"| TP --> U --> fin
    ABN -.-> ANN
    REF --> fin
    VR --> fin
    ANN --> fin

    classDef etu fill:#dbeafe,stroke:#1d4ed8,color:#0b1f4d
    classDef cons fill:#dcfce7,stroke:#15803d,color:#0b3a1c
    classDef sys fill:#f1f5f9,stroke:#475569,color:#1e293b
    classDef adm fill:#ede9fe,stroke:#6d28d9,color:#2e1065
    classDef univ fill:#fef3c7,stroke:#b45309,color:#4a2a04
    classDef issue fill:#fee2e2,stroke:#b91c1c,color:#4c0d0d
    class A,C,E,J,P,U,W etu
    class D,H,K,L,Q,S cons
    class B,G,G2,I,N,O,T,T2,V sys
    class F,GP,TP adm
    class M univ
    class REF,VR,ANN,ABN issue
```

## Diagramme de cas d'utilisation

- Un acteur relié à un paquet a accès à tous les cas de ce paquet : beaucoup moins de lignes croisées.
- Généralisations : Étudiant et Conseiller héritent d'Utilisateur authentifié, Administrateur hérite de Conseiller.
- Nouveaux cas : assigner un dossier, documents requis par destination, tarifs et factures, journal d'audit, choisir une offre, annuler son dossier, mot de passe oublié.
- Pas de paiement en ligne : l'étudiant voit ses factures et le RIB de l'agence, l'administrateur enregistre les paiements reçus.

```mermaid
%%{init: {"flowchart": {"rankSpacing": 30, "nodeSpacing": 30}}}%%
flowchart TB
    VIS["«acteur»<br/>Visiteur"]
    UA["«acteur»<br/>Utilisateur authentifié"]
    ETU["«acteur»<br/>Étudiant"]
    CONS["«acteur»<br/>Conseiller"]
    ADM["«acteur»<br/>Administrateur"]

    subgraph PUB["Site public"]
        direction TB
        p1("Consulter le site vitrine")
        p2("Consulter destinations et programmes")
        p3("Demander un rendez-vous")
        p4("Créer un compte")
    end

    subgraph COM["Espace commun"]
        direction TB
        c1("Se connecter")
        c2("Réinitialiser le mot de passe")
        c3("Gérer son profil")
        c4("Échanger des messages sur un dossier")
        c5("Consulter ses notifications")
    end

    subgraph ESP["Espace étudiant"]
        direction TB
        e1("Remplir le bilan d'orientation")
        e2("Accepter ou refuser les recommandations")
        e3("Uploader ou remplacer un document")
        e4("Suivre candidatures et visa")
        e5("Choisir une offre d'admission")
        e6("Demander logement et accueil aéroport")
        e7("Prendre ou annuler un rendez-vous")
        e8("Consulter ses factures et le RIB de l'agence")
        e9("Annuler son dossier")
    end

    subgraph BOC["Back-office conseiller"]
        direction TB
        k1("Consulter ses dossiers assignés")
        k2("Proposer des programmes")
        k3("Valider ou rejeter un document avec motif")
        k4("Mettre à jour une candidature")
        k5("Gérer la procédure visa")
        k6("Traiter logement et accueil aéroport")
        k7("Gérer ses rendez-vous")
        k8("Créer des tâches et rappels")
    end

    subgraph BOA["Back-office administrateur"]
        direction TB
        a1("Gérer utilisateurs et rôles")
        a2("Assigner ou réassigner un dossier")
        a3("Gérer pays, universités et programmes")
        a4("Définir les documents requis par destination")
        a5("Gérer tarifs et factures, enregistrer les paiements reçus")
        a6("Gérer le contenu du site")
        a7("Consulter les statistiques")
        a8("Consulter le journal d'audit")
    end

    p1 ~~~ p2 ~~~ p3 ~~~ p4
    c1 ~~~ c2 ~~~ c3 ~~~ c4 ~~~ c5
    e1 ~~~ e2 ~~~ e3 ~~~ e4 ~~~ e5 ~~~ e6 ~~~ e7 ~~~ e8 ~~~ e9
    k1 ~~~ k2 ~~~ k3 ~~~ k4 ~~~ k5 ~~~ k6 ~~~ k7 ~~~ k8
    a1 ~~~ a2 ~~~ a3 ~~~ a4 ~~~ a5 ~~~ a6 ~~~ a7 ~~~ a8

    VIS --> PUB
    UA --> COM
    ETU --> ESP
    CONS --> BOC
    ADM --> BOA
    ETU -. "généralisation" .-> UA
    CONS -. "généralisation" .-> UA
    ADM -. "généralisation" .-> CONS

    classDef actor fill:#ffffff,stroke:#111827,color:#111827,stroke-width:1.5px
    class VIS,UA,ETU,CONS,ADM actor
```

## Diagramme de classes

- Etudiant 1 — 0..* Dossier : un étudiant refusé peut revenir l'année suivante (un seul dossier actif).
- Attributs redondants supprimés : rôle en double avec l'héritage, références d'objets en double avec les associations.
- Candidature vise un Programme seulement. Visa est lié à la candidature acceptée, avec plusieurs tentatives possibles.
- Nouvelles classes : Pays, DocumentRequis, HistoriqueStatut, Facture, LigneFacture, Prestation, Tache, EtapeVisa, JournalAudit.
- Document stocke une clé de stockage (cheminStockage) et un numéro de version, plus d'URL.
- Montants en Decimal. Message rattaché au Dossier. RendezVous possible pour un prospect sans compte.
- Paiement enregistré par l'agence : mode ESPECES ou VIREMENT, référence du virement, auteur de l'enregistrement.
- Énumérations StatutDossier et StatutDocument identiques aux diagrammes d'états.

```mermaid
classDiagram
    direction TB

    class Utilisateur {
        <<abstract>>
        +UUID id
        +String nom
        +String prenom
        +String email
        +String telephone
        +String motDePasseHash
        +StatutCompte statutCompte
        +String langue
        +DateTime dateCreation
    }
    class Etudiant {
        +Date dateNaissance
        +String niveauEtudes
        +Decimal budget
        +DateTime consentementDonnees
    }
    class Conseiller {
        +String specialite
    }
    class Administrateur

    Utilisateur <|-- Etudiant
    Utilisateur <|-- Conseiller
    Conseiller <|-- Administrateur

    class Pays {
        +UUID id
        +String code
        +String nom
    }
    class Universite {
        +UUID id
        +String nom
        +String ville
    }
    class Programme {
        +UUID id
        +String intitule
        +String niveau
        +Decimal frais
        +Date dateLimiteCandidature
    }
    class DocumentRequis {
        +UUID id
        +TypeDocument type
        +Boolean obligatoire
        +Integer validiteJours
        +String etape
    }
    Pays "1" -- "*" Universite : héberge
    Universite "1" *-- "*" Programme : propose
    Pays "1" *-- "*" DocumentRequis : exige
    Etudiant "*" --> "*" Pays : souhaite

    class Dossier {
        +UUID id
        +String reference
        +StatutDossier statut
        +String anneeAcademique
        +DateTime dateOuverture
        +DateTime dateCloture
        +changerStatut(nouveau, motif)
    }
    note for Dossier "Un seul dossier actif par étudiant"
    Etudiant "1" -- "0..*" Dossier : possède
    Conseiller "0..1" -- "*" Dossier : est assigné à

    class HistoriqueStatut {
        +UUID id
        +StatutDossier ancien
        +StatutDossier nouveau
        +String motif
        +DateTime date
    }
    Dossier "1" *-- "*" HistoriqueStatut
    HistoriqueStatut "*" --> "1" Utilisateur : auteur

    class BilanOrientation {
        +UUID id
        +JSON reponses
        +DateTime dateSoumission
        +Boolean accepteParEtudiant
    }
    Dossier "1" *-- "0..1" BilanOrientation
    BilanOrientation "*" --> "*" Programme : recommande

    class Document {
        +UUID id
        +TypeDocument type
        +StatutDocument statut
        +String cheminStockage
        +Integer version
        +UUID versionPrecedenteId
        +String motifRejet
        +Date dateExpiration
        +DateTime dateUpload
    }
    Dossier "1" *-- "*" Document
    Document "*" --> "0..1" DocumentRequis : répond à

    class Candidature {
        +UUID id
        +StatutCandidature statut
        +Boolean offreChoisie
        +DateTime dateSoumission
        +DateTime dateReponse
    }
    Dossier "1" *-- "*" Candidature
    Candidature "*" --> "1" Programme : vise

    class Visa {
        +UUID id
        +StatutVisa statut
        +Integer tentative
        +DateTime dateDepot
        +DateTime dateDecision
        +String motifRefus
    }
    class EtapeVisa {
        +String libelle
        +Boolean faite
        +Date echeance
    }
    Dossier "1" *-- "0..*" Visa
    Visa "*" --> "1" Candidature : basé sur l'admission
    Visa "1" *-- "*" EtapeVisa

    class Logement {
        +UUID id
        +String ville
        +Decimal budgetMax
        +StatutDemande statut
        +String optionChoisie
    }
    class AccueilAeroport {
        +UUID id
        +String numeroVol
        +DateTime dateArrivee
        +StatutDemande statut
    }
    Dossier "1" *-- "0..1" Logement
    Dossier "1" *-- "0..1" AccueilAeroport

    class Prestation {
        +UUID id
        +String libelle
        +Decimal prix
    }
    class Facture {
        +UUID id
        +String numero
        +Decimal montantTotal
        +String devise
        +StatutFacture statut
        +Date dateEcheance
        +String cheminPdf
    }
    class LigneFacture {
        +Integer quantite
        +Decimal prixUnitaire
    }
    class Paiement {
        +UUID id
        +Decimal montant
        +ModePaiement mode
        +String referenceVirement
        +Date dateReception
        +String cheminRecu
    }
    Dossier "1" -- "*" Facture
    Facture "1" *-- "1..*" LigneFacture
    LigneFacture "*" --> "1" Prestation
    Facture "1" -- "*" Paiement
    Paiement "*" --> "1" Utilisateur : enregistré par

    class Message {
        +UUID id
        +String contenu
        +DateTime dateEnvoi
        +Boolean lu
    }
    Dossier "1" *-- "*" Message
    Message "*" --> "1" Utilisateur : auteur

    class RendezVous {
        +UUID id
        +DateTime dateHeure
        +StatutRendezVous statut
        +String canal
        +String nomProspect
        +String telephoneProspect
    }
    RendezVous "*" --> "0..1" Etudiant : avec
    RendezVous "*" --> "1" Conseiller : tenu par

    class Tache {
        +UUID id
        +String titre
        +Date echeance
        +Boolean terminee
    }
    Dossier "1" -- "*" Tache
    Tache "*" --> "1" Conseiller : assignée à

    class Notification {
        +UUID id
        +TypeNotification type
        +String canal
        +String message
        +Boolean lue
        +DateTime dateCreation
    }
    Utilisateur "1" -- "*" Notification : reçoit

    class JournalAudit {
        +UUID id
        +String action
        +String entite
        +UUID entiteId
        +String adresseIP
        +DateTime date
    }
    JournalAudit "*" --> "1" Utilisateur : acteur

    class StatutDossier {
        <<enumeration>>
        PROSPECT
        BILAN_EN_COURS
        RECOMMANDATIONS_PROPOSEES
        ATTENTE_ACOMPTE
        DOCUMENTS_EN_COLLECTE
        CANDIDATURES_EN_COURS
        ATTENTE_REPONSES
        CHOIX_OFFRE
        VISA_EN_COURS
        VISA_REFUSE
        PREPARATION_DEPART
        PARTI
        REFUSE
        SUSPENDU
        ANNULE
        ARCHIVE
    }
    class ModePaiement {
        <<enumeration>>
        ESPECES
        VIREMENT
    }
    class StatutFacture {
        <<enumeration>>
        EMISE
        PARTIELLEMENT_PAYEE
        PAYEE
        ANNULEE
    }
    class StatutDocument {
        <<enumeration>>
        EN_ATTENTE
        SOUMIS
        VALIDE
        REJETE
        EXPIRE
    }
```

## Diagramme de composants

- Aucune passerelle de paiement : l'étudiant paie à l'agence ou par virement, l'administrateur enregistre le paiement.
- Autorisation (rôles + accès au dossier) séparée de l'authentification.
- Modules ajoutés : messagerie, rendez-vous et tâches, catalogue, utilisateurs, contenu du site, journal d'audit.
- File de jobs et worker pour les emails, WhatsApp, reçus PDF et relances.

```mermaid
flowchart TB
    subgraph CLI["Clients"]
        WEB["Application web Next.js<br/>site public · espace étudiant · back-office<br/>routes protégées par rôle"]
    end

    subgraph BE["Backend NestJS"]
        API["API REST"]
        AUTH["Authentification<br/>JWT + jeton de rafraîchissement"]
        RBAC["Autorisation<br/>rôles + accès au dossier"]
        subgraph MOD["Modules métier"]
            direction LR
            subgraph G1["Cœur du dossier"]
                direction TB
                M3["Dossiers et workflow<br/>machine à états"]
                M4["Documents"]
                M5["Candidatures et visa"]
                M2["Catalogue<br/>pays · universités · programmes<br/>documents requis"]
            end
            subgraph G2["Relation étudiant"]
                direction TB
                M6["Facturation<br/>factures · paiements reçus · reçus PDF"]
                M7["Messagerie"]
                M8["Rendez-vous et tâches"]
                M9["Notifications"]
            end
            subgraph G3["Administration"]
                direction TB
                M1["Utilisateurs"]
                M10["Statistiques"]
                M11["Contenu du site"]
                M12["Journal d'audit"]
            end
        end
    end

    subgraph ASY["Traitements asynchrones"]
        QUEUE["File de jobs<br/>Redis + BullMQ"]
        WORK["Worker<br/>emails · WhatsApp · reçus PDF · relances"]
    end

    subgraph DATA["Données"]
        PG[("PostgreSQL")]
        S3[("Stockage objet<br/>privé et chiffré")]
    end

    subgraph EXT["Services externes"]
        MAIL["Email transactionnel"]
        WA["WhatsApp Business API"]
    end

    WEB -->|"HTTPS / REST"| API
    API --> AUTH --> RBAC --> MOD
    MOD --> PG
    M4 --> S3
    M6 --> QUEUE
    M9 --> QUEUE --> WORK
    WORK --> MAIL
    WORK --> WA
    WORK --> DATA
```

## Diagramme de déploiement

- Nginx décrit comme reverse proxy TLS (ce n'est pas un CDN).
- Conteneurs Docker, avec Redis et un worker.
- Lieu d'hébergement indiqué : au Maroc, ou à l'étranger après autorisation de la CNDP (loi 09-08).
- Sauvegardes chiffrées hors site, supervision et environnement de recette.
- Fichiers servis uniquement par URL signée.

```mermaid
flowchart TB
    subgraph USERS["Utilisateurs"]
        direction LR
        B1["Navigateur<br/>visiteur · étudiant"]
        B2["Navigateur<br/>conseiller · admin"]
    end

    subgraph PROD["«nœud» Serveur de production"]
        LOC>"Hébergé au Maroc, ou à l'étranger<br/>après autorisation de la CNDP<br/>Données sur le même hébergeur"]
        NGX["Nginx<br/>reverse proxy · TLS Let's Encrypt"]
        subgraph DOCKER["«environnement» Docker Compose"]
            direction LR
            FE["Conteneur Next.js"]
            APIC["Conteneur API NestJS"]
            WK["Conteneur Worker"]
            RD[("Redis")]
        end
    end

    subgraph DATA["«nœud» Données"]
        PG[("PostgreSQL<br/>disque chiffré")]
        OBJ[("Stockage objet S3 compatible<br/>privé · chiffré<br/>accès par URL signée")]
    end

    subgraph EXT["Services externes"]
        direction LR
        MAIL["Email transactionnel"]
        WA["WhatsApp Business API"]
    end

    subgraph OPS["Exploitation"]
        direction LR
        BCK[("Sauvegardes quotidiennes chiffrées<br/>hors site · rétention 30 jours")]
        MON["Supervision<br/>logs · disponibilité · alertes"]
        STG["Environnement de recette<br/>même configuration · données fictives"]
    end

    USERS -->|"HTTPS"| NGX
    NGX --> FE
    NGX --> APIC
    APIC --> RD
    WK --> RD
    DOCKER --> DATA
    DOCKER -->|"API sortantes"| EXT
    DATA --> BCK
```

## Séquence — inscription et activation du compte

- Cas « email déjà utilisé » et « jeton expiré » en blocs alt.
- Une transaction crée Utilisateur INACTIF, Etudiant et Dossier PROSPECT : statut du compte et statut du dossier sont distincts.
- Consentement aux données horodaté. Mot de passe haché.
- Email envoyé par la file de jobs. Jeton à usage unique valable 24 h.
- Activation en POST depuis la page du lien, car les antivirus de messagerie ouvrent les liens GET.

```mermaid
sequenceDiagram
    autonumber
    actor V as Visiteur
    participant F as Frontend (site public)
    participant A as API Backend
    participant DB as Base de données
    participant W as Worker (file de jobs)
    participant E as Service email

    V->>F: Remplit le formulaire et accepte la politique de données
    F->>A: POST /api/auth/inscription
    A->>A: Valide les champs et applique la limite de requêtes
    A->>DB: Recherche l'email
    alt Email déjà utilisé
        DB-->>A: Utilisateur trouvé
        A-->>F: 409 Conflit
        F-->>V: Un compte existe déjà, lien connexion ou mot de passe oublié
    else Email disponible
        DB-->>A: Aucun résultat
        A->>A: Hache le mot de passe (Argon2 ou bcrypt)
        A->>DB: Transaction : Utilisateur INACTIF + Etudiant + Dossier PROSPECT + consentement horodaté
        A->>W: Job email d'activation (jeton à usage unique, expire en 24 h)
        A-->>F: 201 Créé
        F-->>V: Vérifiez votre boîte mail
        W->>E: Envoie l'email d'activation
        E-->>V: Email avec lien d'activation
    end

    V->>F: Ouvre le lien d'activation
    F->>A: POST /api/auth/activation avec le jeton
    A->>DB: Vérifie le jeton : existe, non utilisé, non expiré
    alt Jeton valide
        A->>DB: Compte ACTIF et jeton invalidé
        A-->>F: 200 + session
        F-->>V: Redirection vers l'espace étudiant (bilan d'orientation)
    else Jeton expiré ou invalide
        A-->>F: 410 Expiré
        F-->>V: Propose de renvoyer l'email d'activation
    end
```

## Séquence — mise à jour d'une candidature

- Vérification des droits et de la transition avant toute modification.
- Candidature, HistoriqueStatut et JournalAudit écrits dans une même transaction.
- Le dossier passe à CHOIX_OFFRE ou REFUSE quand toutes les réponses sont reçues.
- Correction : l'étudiant consulte le statut depuis son espace, plus depuis le back-office.

```mermaid
sequenceDiagram
    autonumber
    actor C as Conseiller
    participant BO as Back-office conseiller
    participant A as API Backend
    participant DB as Base de données
    participant W as Worker notifications
    actor E as Étudiant
    participant FE as Espace étudiant

    C->>BO: Ouvre le dossier de l'étudiant
    BO->>A: GET /dossiers/{id}
    A->>A: Vérifie les droits (conseiller assigné ou admin)
    A->>DB: Charge le dossier et ses candidatures
    A-->>BO: Dossier
    C->>BO: Change le statut d'une candidature et joint la réponse de l'université
    BO->>A: PATCH /candidatures/{id}
    A->>A: Vérifie les droits et que la transition est autorisée
    alt Transition interdite
        A-->>BO: 422 avec le message d'erreur
    else Transition autorisée
        A->>DB: Transaction : candidature + HistoriqueStatut + JournalAudit
        opt Toutes les réponses sont reçues
            A->>DB: Dossier passe à CHOIX_OFFRE ou REFUSE
        end
        A->>W: Job de notification
        A-->>BO: 200 + candidature à jour
        W-->>E: Email ou WhatsApp : candidature mise à jour
        E->>FE: Se connecte à son espace
        FE->>A: GET /moi/dossier
        A->>A: Vérifie que le dossier appartient à l'étudiant
        A-->>FE: Dossier et candidatures à jour
        FE-->>E: Affiche le nouveau statut
    end
```

## Séquence — enregistrement d'un paiement

- Paiement hors plateforme : en espèces à l'agence ou par virement avec la référence du dossier.
- L'administrateur enregistre le montant, le mode, la référence et la date de réception.
- Contrôles : rôle administrateur, montant inférieur ou égal au reste dû, facture non annulée.
- Paiement, statut de la facture et journal d'audit écrits dans une même transaction.
- L'acompte entièrement payé fait avancer le dossier. Reçu PDF et email envoyés par le worker.

```mermaid
sequenceDiagram
    autonumber
    actor E as Étudiant
    participant FE as Espace étudiant
    actor AD as Administrateur
    participant BO as Back-office administrateur
    participant A as API Backend
    participant DB as Base de données
    participant W as Worker

    E->>FE: Consulte sa facture, le reste dû et le RIB de l'agence
    E-->>AD: Paie en espèces à l'agence, ou par virement avec la référence du dossier
    Note over E,AD: Hors plateforme : aucune donnée bancaire ne passe par le système
    AD->>BO: Ouvre la facture et choisit Enregistrer un paiement
    AD->>BO: Saisit le montant, le mode (espèces ou virement), la référence et la date de réception
    BO->>A: POST /factures/{id}/paiements
    A->>A: Vérifie le rôle administrateur et que le montant ne dépasse pas le reste dû
    alt Montant trop élevé ou facture annulée
        A-->>BO: 422 avec le message d'erreur
    else Saisie valide
        A->>DB: Transaction : Paiement + statut de la Facture (PARTIELLEMENT_PAYEE ou PAYEE) + JournalAudit
        opt La facture d'acompte est entièrement payée
            A->>DB: Dossier passe de ATTENTE_ACOMPTE à DOCUMENTS_EN_COLLECTE
        end
        A->>W: Jobs : générer le reçu PDF et prévenir l'étudiant
        A-->>BO: 201 + facture à jour
        W->>W: Génère le reçu PDF et le dépose dans le stockage objet
        W-->>E: Email : paiement reçu, avec le reçu
    end
    E->>FE: Ouvre ses factures
    FE->>A: GET /moi/factures
    A-->>FE: Facture PAYEE et reçu téléchargeable
```

## Séquence — envoi et validation d'un document

- Correction : le conseiller passe par le back-office, plus par l'espace étudiant.
- Contrôle du format et du type réel du fichier.
- Clé de stockage enregistrée. URL signée de 5 minutes générée à chaque consultation, consultation journalisée.
- Motif obligatoire en cas de rejet.
- Le dossier passe à CANDIDATURES_EN_COURS quand tous les documents requis sont validés.

```mermaid
sequenceDiagram
    autonumber
    actor E as Étudiant
    participant FE as Espace étudiant
    participant A as API Backend
    participant S as Stockage objet privé
    participant DB as Base de données
    participant W as Worker notifications
    participant BO as Back-office conseiller
    actor C as Conseiller

    E->>FE: Choisit le type de document et le fichier
    FE->>FE: Contrôle le format (PDF, JPG, PNG) et la taille
    FE->>A: POST /dossiers/{id}/documents
    A->>A: Vérifie les droits, le type réel du fichier et la taille
    A->>S: Stocke le fichier chiffré sous une clé interne
    S-->>A: OK
    A->>DB: Crée le Document SOUMIS, version n+1, cheminStockage = clé
    A->>W: Job : prévenir le conseiller assigné
    A-->>FE: 201 + document
    W-->>C: Nouveau document à valider

    C->>BO: Ouvre le dossier puis le document
    BO->>A: GET /documents/{id}/lien
    A->>A: Vérifie les droits et journalise la consultation
    A->>S: Génère une URL signée valable 5 minutes
    A-->>BO: URL signée
    BO->>S: Affiche le fichier
    C->>BO: Valide ou rejette le document
    BO->>A: PATCH /documents/{id} avec statut et motif
    alt Rejet sans motif
        A-->>BO: 422 Motif obligatoire
    else Décision complète
        A->>DB: Met à jour le statut + JournalAudit
        opt Tous les documents requis sont validés
            A->>DB: Dossier passe à CANDIDATURES_EN_COURS
        end
        A->>W: Job : prévenir l'étudiant
        A-->>BO: 200
        W-->>E: Document validé, ou rejeté avec le motif
    end
```

## Diagramme d'états — statut du dossier

- Les noms d'états sont exactement ceux de l'énumération StatutDossier.
- Nouveaux états : RECOMMANDATIONS_PROPOSEES, ATTENTE_ACOMPTE, CHOIX_OFFRE, SUSPENDU, ANNULE, ARCHIVE.
- Décision après toutes les réponses des universités.
- Recours possible après un refus de visa.

```mermaid
stateDiagram-v2
    [*] --> PROSPECT : compte créé
    PROSPECT --> BILAN_EN_COURS : bilan démarré
    BILAN_EN_COURS --> RECOMMANDATIONS_PROPOSEES : bilan soumis et conseiller assigné
    RECOMMANDATIONS_PROPOSEES --> BILAN_EN_COURS : étudiant refuse les propositions
    RECOMMANDATIONS_PROPOSEES --> ATTENTE_ACOMPTE : étudiant accepte, facture d'acompte émise
    ATTENTE_ACOMPTE --> DOCUMENTS_EN_COLLECTE : acompte reçu et enregistré par l'agence
    DOCUMENTS_EN_COLLECTE --> CANDIDATURES_EN_COURS : tous les documents requis validés
    CANDIDATURES_EN_COURS --> ATTENTE_REPONSES : candidatures soumises
    ATTENTE_REPONSES --> CHOIX_OFFRE : toutes les réponses reçues, au moins une acceptation
    ATTENTE_REPONSES --> REFUSE : toutes les réponses reçues, aucune acceptation
    CHOIX_OFFRE --> VISA_EN_COURS : offre choisie et confirmée
    VISA_EN_COURS --> PREPARATION_DEPART : visa accordé
    VISA_EN_COURS --> VISA_REFUSE : visa refusé
    VISA_REFUSE --> VISA_EN_COURS : recours ou nouvelle demande
    PREPARATION_DEPART --> PARTI : solde reçu, logement et accueil organisés

    SUSPENDU --> ANNULE : délai de régularisation dépassé
    REFUSE --> ARCHIVE : archivage
    VISA_REFUSE --> ARCHIVE : pas de recours
    PARTI --> ARCHIVE : clôture
    ANNULE --> ARCHIVE : archivage
    ARCHIVE --> [*]

    note right of SUSPENDU
        Atteint depuis tout état actif
        (de PROSPECT à PREPARATION_DEPART)
        en cas d'impayé. Revient à l'état
        d'origine une fois régularisé.
    end note
    note right of ANNULE
        Atteint depuis tout état actif :
        abandon de l'étudiant ou annulation
        par l'agence, avec motif obligatoire.
    end note
```

## Diagramme d'états — statut d'un document

- Nouvel état EXPIRE (passeport, relevé bancaire de moins de 3 mois).
- Un document validé peut être redemandé dans une nouvelle version.
- Les anciennes versions sont conservées. Motif obligatoire au rejet.

```mermaid
stateDiagram-v2
    [*] --> EN_ATTENTE : document requis ajouté à la checklist
    EN_ATTENTE --> SOUMIS : étudiant uploade le fichier
    SOUMIS --> VALIDE : conseiller approuve
    SOUMIS --> REJETE : conseiller rejette avec motif obligatoire
    REJETE --> SOUMIS : étudiant envoie une nouvelle version
    VALIDE --> EXPIRE : date d'expiration dépassée
    VALIDE --> EN_ATTENTE : nouvelle version demandée
    EXPIRE --> SOUMIS : nouvelle version envoyée
    VALIDE --> [*] : dossier archivé

    note right of SOUMIS
        Chaque envoi crée une nouvelle version.
        Les versions précédentes sont conservées.
    end note
```
