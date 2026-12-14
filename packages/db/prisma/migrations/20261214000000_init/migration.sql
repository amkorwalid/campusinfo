-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "StatutDossier" AS ENUM ('PROSPECT', 'BILAN_EN_COURS', 'RECOMMANDATIONS_PROPOSEES', 'ATTENTE_ACOMPTE', 'DOCUMENTS_EN_COLLECTE', 'CANDIDATURES_EN_COURS', 'ATTENTE_REPONSES', 'CHOIX_OFFRE', 'VISA_EN_COURS', 'VISA_REFUSE', 'PREPARATION_DEPART', 'PARTI', 'REFUSE', 'SUSPENDU', 'ANNULE', 'ARCHIVE');

-- CreateEnum
CREATE TYPE "StatutDocument" AS ENUM ('EN_ATTENTE', 'SOUMIS', 'VALIDE', 'REJETE', 'EXPIRE');

-- CreateEnum
CREATE TYPE "StatutFacture" AS ENUM ('EMISE', 'PARTIELLEMENT_PAYEE', 'PAYEE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "ModePaiement" AS ENUM ('ESPECES', 'VIREMENT');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ETUDIANT', 'CONSEILLER', 'ADMINISTRATEUR');

-- CreateEnum
CREATE TYPE "StatutCompte" AS ENUM ('INACTIF', 'ACTIF', 'DESACTIVE');

-- CreateEnum
CREATE TYPE "TypeDocument" AS ENUM ('PASSEPORT', 'CIN', 'ACTE_NAISSANCE', 'PHOTO_IDENTITE', 'BACCALAUREAT', 'RELEVE_NOTES', 'DIPLOME', 'CERTIFICAT_LANGUE', 'LETTRE_MOTIVATION', 'CV', 'RELEVE_BANCAIRE', 'ATTESTATION_PRISE_EN_CHARGE', 'LETTRE_ADMISSION', 'AUTRE');

-- CreateEnum
CREATE TYPE "StatutCandidature" AS ENUM ('EN_PREPARATION', 'SOUMISE', 'ACCEPTEE', 'LISTE_ATTENTE', 'REFUSEE', 'RETIREE');

-- CreateEnum
CREATE TYPE "StatutVisa" AS ENUM ('EN_PREPARATION', 'DEPOSE', 'ACCORDE', 'REFUSE', 'RECOURS');

-- CreateEnum
CREATE TYPE "StatutDemande" AS ENUM ('DEMANDEE', 'EN_COURS', 'CONFIRMEE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "StatutRendezVous" AS ENUM ('DEMANDE', 'CONFIRME', 'HONORE', 'ANNULE', 'ABSENT');

-- CreateEnum
CREATE TYPE "TypeNotification" AS ENUM ('STATUT_DOSSIER', 'DOCUMENT', 'CANDIDATURE', 'VISA', 'MESSAGE', 'FACTURE', 'PAIEMENT', 'RENDEZ_VOUS', 'RAPPEL');

-- CreateEnum
CREATE TYPE "CanalRendezVous" AS ENUM ('AGENCE', 'TELEPHONE', 'VISIO');

-- CreateEnum
CREATE TYPE "CanalNotification" AS ENUM ('APPLICATION', 'EMAIL', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "TypeFacture" AS ENUM ('ACOMPTE', 'SOLDE', 'AUTRE');

-- CreateTable
CREATE TABLE "Utilisateur" (
    "id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT,
    "motDePasseHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "statutCompte" "StatutCompte" NOT NULL DEFAULT 'INACTIF',
    "langue" TEXT NOT NULL DEFAULT 'fr',
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Etudiant" (
    "utilisateurId" UUID NOT NULL,
    "dateNaissance" DATE,
    "niveauEtudes" TEXT,
    "budget" DECIMAL(12,2),
    "consentementDonnees" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Etudiant_pkey" PRIMARY KEY ("utilisateurId")
);

-- CreateTable
CREATE TABLE "Conseiller" (
    "utilisateurId" UUID NOT NULL,
    "specialite" TEXT,

    CONSTRAINT "Conseiller_pkey" PRIMARY KEY ("utilisateurId")
);

-- CreateTable
CREATE TABLE "Pays" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,

    CONSTRAINT "Pays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EtudiantPays" (
    "etudiantId" UUID NOT NULL,
    "paysId" UUID NOT NULL,

    CONSTRAINT "EtudiantPays_pkey" PRIMARY KEY ("etudiantId","paysId")
);

-- CreateTable
CREATE TABLE "Universite" (
    "id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "ville" TEXT NOT NULL,
    "paysId" UUID NOT NULL,

    CONSTRAINT "Universite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Programme" (
    "id" UUID NOT NULL,
    "intitule" TEXT NOT NULL,
    "niveau" TEXT NOT NULL,
    "frais" DECIMAL(12,2),
    "dateLimiteCandidature" DATE,
    "universiteId" UUID NOT NULL,

    CONSTRAINT "Programme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentRequis" (
    "id" UUID NOT NULL,
    "type" "TypeDocument" NOT NULL,
    "obligatoire" BOOLEAN NOT NULL DEFAULT true,
    "validiteJours" INTEGER,
    "etape" TEXT,
    "paysId" UUID NOT NULL,

    CONSTRAINT "DocumentRequis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dossier" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "statut" "StatutDossier" NOT NULL DEFAULT 'PROSPECT',
    "anneeAcademique" TEXT,
    "dateOuverture" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateCloture" TIMESTAMP(3),
    "etudiantId" UUID NOT NULL,
    "conseillerId" UUID,

    CONSTRAINT "Dossier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoriqueStatut" (
    "id" UUID NOT NULL,
    "ancien" "StatutDossier",
    "nouveau" "StatutDossier" NOT NULL,
    "motif" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dossierId" UUID NOT NULL,
    "auteurId" UUID NOT NULL,

    CONSTRAINT "HistoriqueStatut_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BilanOrientation" (
    "id" UUID NOT NULL,
    "reponses" JSONB NOT NULL,
    "dateSoumission" TIMESTAMP(3),
    "accepteParEtudiant" BOOLEAN,
    "dossierId" UUID NOT NULL,

    CONSTRAINT "BilanOrientation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BilanProgramme" (
    "bilanId" UUID NOT NULL,
    "programmeId" UUID NOT NULL,

    CONSTRAINT "BilanProgramme_pkey" PRIMARY KEY ("bilanId","programmeId")
);

-- CreateTable
CREATE TABLE "Document" (
    "id" UUID NOT NULL,
    "type" "TypeDocument" NOT NULL,
    "statut" "StatutDocument" NOT NULL DEFAULT 'EN_ATTENTE',
    "cheminStockage" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "versionPrecedenteId" UUID,
    "motifRejet" TEXT,
    "dateExpiration" DATE,
    "dateUpload" TIMESTAMP(3),
    "dossierId" UUID NOT NULL,
    "documentRequisId" UUID,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Candidature" (
    "id" UUID NOT NULL,
    "statut" "StatutCandidature" NOT NULL DEFAULT 'EN_PREPARATION',
    "offreChoisie" BOOLEAN NOT NULL DEFAULT false,
    "dateSoumission" TIMESTAMP(3),
    "dateReponse" TIMESTAMP(3),
    "dossierId" UUID NOT NULL,
    "programmeId" UUID NOT NULL,

    CONSTRAINT "Candidature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Visa" (
    "id" UUID NOT NULL,
    "statut" "StatutVisa" NOT NULL DEFAULT 'EN_PREPARATION',
    "tentative" INTEGER NOT NULL DEFAULT 1,
    "dateDepot" TIMESTAMP(3),
    "dateDecision" TIMESTAMP(3),
    "motifRefus" TEXT,
    "dossierId" UUID NOT NULL,
    "candidatureId" UUID NOT NULL,

    CONSTRAINT "Visa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EtapeVisa" (
    "id" UUID NOT NULL,
    "libelle" TEXT NOT NULL,
    "faite" BOOLEAN NOT NULL DEFAULT false,
    "echeance" DATE,
    "visaId" UUID NOT NULL,

    CONSTRAINT "EtapeVisa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Logement" (
    "id" UUID NOT NULL,
    "ville" TEXT NOT NULL,
    "budgetMax" DECIMAL(12,2),
    "statut" "StatutDemande" NOT NULL DEFAULT 'DEMANDEE',
    "optionChoisie" TEXT,
    "dossierId" UUID NOT NULL,

    CONSTRAINT "Logement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccueilAeroport" (
    "id" UUID NOT NULL,
    "numeroVol" TEXT,
    "dateArrivee" TIMESTAMP(3),
    "statut" "StatutDemande" NOT NULL DEFAULT 'DEMANDEE',
    "dossierId" UUID NOT NULL,

    CONSTRAINT "AccueilAeroport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prestation" (
    "id" UUID NOT NULL,
    "libelle" TEXT NOT NULL,
    "prix" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "Prestation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Facture" (
    "id" UUID NOT NULL,
    "numero" TEXT NOT NULL,
    "type" "TypeFacture" NOT NULL,
    "montantTotal" DECIMAL(12,2) NOT NULL,
    "devise" TEXT NOT NULL DEFAULT 'MAD',
    "statut" "StatutFacture" NOT NULL DEFAULT 'EMISE',
    "dateEmission" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateEcheance" DATE,
    "cheminPdf" TEXT,
    "dossierId" UUID NOT NULL,

    CONSTRAINT "Facture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneFacture" (
    "id" UUID NOT NULL,
    "quantite" INTEGER NOT NULL DEFAULT 1,
    "prixUnitaire" DECIMAL(12,2) NOT NULL,
    "factureId" UUID NOT NULL,
    "prestationId" UUID NOT NULL,

    CONSTRAINT "LigneFacture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Paiement" (
    "id" UUID NOT NULL,
    "montant" DECIMAL(12,2) NOT NULL,
    "mode" "ModePaiement" NOT NULL,
    "referenceVirement" TEXT,
    "dateReception" DATE NOT NULL,
    "cheminRecu" TEXT,
    "factureId" UUID NOT NULL,
    "enregistreParId" UUID NOT NULL,

    CONSTRAINT "Paiement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" UUID NOT NULL,
    "contenu" TEXT NOT NULL,
    "dateEnvoi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lu" BOOLEAN NOT NULL DEFAULT false,
    "dossierId" UUID NOT NULL,
    "auteurId" UUID NOT NULL,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RendezVous" (
    "id" UUID NOT NULL,
    "dateHeure" TIMESTAMP(3) NOT NULL,
    "statut" "StatutRendezVous" NOT NULL DEFAULT 'DEMANDE',
    "canal" "CanalRendezVous" NOT NULL,
    "nomProspect" TEXT,
    "telephoneProspect" TEXT,
    "etudiantId" UUID,
    "conseillerId" UUID NOT NULL,

    CONSTRAINT "RendezVous_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tache" (
    "id" UUID NOT NULL,
    "titre" TEXT NOT NULL,
    "echeance" DATE,
    "terminee" BOOLEAN NOT NULL DEFAULT false,
    "dossierId" UUID NOT NULL,
    "conseillerId" UUID NOT NULL,

    CONSTRAINT "Tache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "type" "TypeNotification" NOT NULL,
    "canal" "CanalNotification" NOT NULL,
    "message" TEXT NOT NULL,
    "lue" BOOLEAN NOT NULL DEFAULT false,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "utilisateurId" UUID NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalAudit" (
    "id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "entiteId" UUID,
    "adresseIP" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acteurId" UUID NOT NULL,

    CONSTRAINT "JournalAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_email_key" ON "Utilisateur"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Pays_code_key" ON "Pays"("code");

-- CreateIndex
CREATE INDEX "EtudiantPays_paysId_idx" ON "EtudiantPays"("paysId");

-- CreateIndex
CREATE INDEX "Universite_paysId_idx" ON "Universite"("paysId");

-- CreateIndex
CREATE INDEX "Programme_universiteId_idx" ON "Programme"("universiteId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentRequis_paysId_type_key" ON "DocumentRequis"("paysId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "Dossier_reference_key" ON "Dossier"("reference");

-- CreateIndex
CREATE INDEX "Dossier_etudiantId_idx" ON "Dossier"("etudiantId");

-- CreateIndex
CREATE INDEX "Dossier_conseillerId_statut_idx" ON "Dossier"("conseillerId", "statut");

-- CreateIndex
CREATE INDEX "Dossier_statut_idx" ON "Dossier"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "Dossier_un_actif_par_etudiant" ON "Dossier"("etudiantId") WHERE ("statut" <> 'ARCHIVE');

-- CreateIndex
CREATE INDEX "HistoriqueStatut_dossierId_date_idx" ON "HistoriqueStatut"("dossierId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "BilanOrientation_dossierId_key" ON "BilanOrientation"("dossierId");

-- CreateIndex
CREATE INDEX "BilanProgramme_programmeId_idx" ON "BilanProgramme"("programmeId");

-- CreateIndex
CREATE UNIQUE INDEX "Document_versionPrecedenteId_key" ON "Document"("versionPrecedenteId");

-- CreateIndex
CREATE INDEX "Document_dossierId_type_idx" ON "Document"("dossierId", "type");

-- CreateIndex
CREATE INDEX "Document_documentRequisId_idx" ON "Document"("documentRequisId");

-- CreateIndex
CREATE INDEX "Document_statut_dateExpiration_idx" ON "Document"("statut", "dateExpiration");

-- CreateIndex
CREATE INDEX "Candidature_programmeId_idx" ON "Candidature"("programmeId");

-- CreateIndex
CREATE UNIQUE INDEX "Candidature_dossierId_programmeId_key" ON "Candidature"("dossierId", "programmeId");

-- CreateIndex
CREATE UNIQUE INDEX "Candidature_une_offre_choisie" ON "Candidature"("dossierId") WHERE ("offreChoisie" = true);

-- CreateIndex
CREATE INDEX "Visa_candidatureId_idx" ON "Visa"("candidatureId");

-- CreateIndex
CREATE UNIQUE INDEX "Visa_dossierId_tentative_key" ON "Visa"("dossierId", "tentative");

-- CreateIndex
CREATE INDEX "EtapeVisa_visaId_idx" ON "EtapeVisa"("visaId");

-- CreateIndex
CREATE UNIQUE INDEX "Logement_dossierId_key" ON "Logement"("dossierId");

-- CreateIndex
CREATE UNIQUE INDEX "AccueilAeroport_dossierId_key" ON "AccueilAeroport"("dossierId");

-- CreateIndex
CREATE UNIQUE INDEX "Facture_numero_key" ON "Facture"("numero");

-- CreateIndex
CREATE INDEX "Facture_dossierId_idx" ON "Facture"("dossierId");

-- CreateIndex
CREATE INDEX "Facture_statut_idx" ON "Facture"("statut");

-- CreateIndex
CREATE INDEX "LigneFacture_factureId_idx" ON "LigneFacture"("factureId");

-- CreateIndex
CREATE INDEX "LigneFacture_prestationId_idx" ON "LigneFacture"("prestationId");

-- CreateIndex
CREATE INDEX "Paiement_factureId_idx" ON "Paiement"("factureId");

-- CreateIndex
CREATE INDEX "Message_dossierId_dateEnvoi_idx" ON "Message"("dossierId", "dateEnvoi");

-- CreateIndex
CREATE INDEX "RendezVous_conseillerId_dateHeure_idx" ON "RendezVous"("conseillerId", "dateHeure");

-- CreateIndex
CREATE INDEX "RendezVous_etudiantId_idx" ON "RendezVous"("etudiantId");

-- CreateIndex
CREATE INDEX "Tache_conseillerId_terminee_idx" ON "Tache"("conseillerId", "terminee");

-- CreateIndex
CREATE INDEX "Tache_dossierId_idx" ON "Tache"("dossierId");

-- CreateIndex
CREATE INDEX "Notification_utilisateurId_lue_idx" ON "Notification"("utilisateurId", "lue");

-- CreateIndex
CREATE INDEX "JournalAudit_entite_entiteId_idx" ON "JournalAudit"("entite", "entiteId");

-- CreateIndex
CREATE INDEX "JournalAudit_acteurId_idx" ON "JournalAudit"("acteurId");

-- CreateIndex
CREATE INDEX "JournalAudit_date_idx" ON "JournalAudit"("date");

-- AddForeignKey
ALTER TABLE "Etudiant" ADD CONSTRAINT "Etudiant_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conseiller" ADD CONSTRAINT "Conseiller_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtudiantPays" ADD CONSTRAINT "EtudiantPays_etudiantId_fkey" FOREIGN KEY ("etudiantId") REFERENCES "Etudiant"("utilisateurId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtudiantPays" ADD CONSTRAINT "EtudiantPays_paysId_fkey" FOREIGN KEY ("paysId") REFERENCES "Pays"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Universite" ADD CONSTRAINT "Universite_paysId_fkey" FOREIGN KEY ("paysId") REFERENCES "Pays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programme" ADD CONSTRAINT "Programme_universiteId_fkey" FOREIGN KEY ("universiteId") REFERENCES "Universite"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRequis" ADD CONSTRAINT "DocumentRequis_paysId_fkey" FOREIGN KEY ("paysId") REFERENCES "Pays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dossier" ADD CONSTRAINT "Dossier_etudiantId_fkey" FOREIGN KEY ("etudiantId") REFERENCES "Etudiant"("utilisateurId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dossier" ADD CONSTRAINT "Dossier_conseillerId_fkey" FOREIGN KEY ("conseillerId") REFERENCES "Conseiller"("utilisateurId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoriqueStatut" ADD CONSTRAINT "HistoriqueStatut_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoriqueStatut" ADD CONSTRAINT "HistoriqueStatut_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BilanOrientation" ADD CONSTRAINT "BilanOrientation_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BilanProgramme" ADD CONSTRAINT "BilanProgramme_bilanId_fkey" FOREIGN KEY ("bilanId") REFERENCES "BilanOrientation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BilanProgramme" ADD CONSTRAINT "BilanProgramme_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "Programme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_versionPrecedenteId_fkey" FOREIGN KEY ("versionPrecedenteId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_documentRequisId_fkey" FOREIGN KEY ("documentRequisId") REFERENCES "DocumentRequis"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Candidature" ADD CONSTRAINT "Candidature_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Candidature" ADD CONSTRAINT "Candidature_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "Programme"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visa" ADD CONSTRAINT "Visa_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visa" ADD CONSTRAINT "Visa_candidatureId_fkey" FOREIGN KEY ("candidatureId") REFERENCES "Candidature"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtapeVisa" ADD CONSTRAINT "EtapeVisa_visaId_fkey" FOREIGN KEY ("visaId") REFERENCES "Visa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Logement" ADD CONSTRAINT "Logement_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccueilAeroport" ADD CONSTRAINT "AccueilAeroport_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneFacture" ADD CONSTRAINT "LigneFacture_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneFacture" ADD CONSTRAINT "LigneFacture_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES "Prestation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_enregistreParId_fkey" FOREIGN KEY ("enregistreParId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RendezVous" ADD CONSTRAINT "RendezVous_etudiantId_fkey" FOREIGN KEY ("etudiantId") REFERENCES "Etudiant"("utilisateurId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RendezVous" ADD CONSTRAINT "RendezVous_conseillerId_fkey" FOREIGN KEY ("conseillerId") REFERENCES "Conseiller"("utilisateurId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tache" ADD CONSTRAINT "Tache_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "Dossier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tache" ADD CONSTRAINT "Tache_conseillerId_fkey" FOREIGN KEY ("conseillerId") REFERENCES "Conseiller"("utilisateurId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalAudit" ADD CONSTRAINT "JournalAudit_acteurId_fkey" FOREIGN KEY ("acteurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- =====================================================================
-- Ajouté à la main : contraintes CHECK, que Prisma n'exprime pas dans le schéma.
-- =====================================================================

-- Rendez-vous avec un étudiant, ou avec un prospect sans compte identifié par nom et téléphone
ALTER TABLE "RendezVous" ADD CONSTRAINT "RendezVous_etudiant_ou_prospect_check"
  CHECK ("etudiantId" IS NOT NULL OR ("nomProspect" IS NOT NULL AND "telephoneProspect" IS NOT NULL));

-- Montants
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_montant_check" CHECK ("montant" > 0);
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_montantTotal_check" CHECK ("montantTotal" >= 0);
ALTER TABLE "LigneFacture" ADD CONSTRAINT "LigneFacture_prixUnitaire_check" CHECK ("prixUnitaire" >= 0);
ALTER TABLE "LigneFacture" ADD CONSTRAINT "LigneFacture_quantite_check" CHECK ("quantite" > 0);
ALTER TABLE "Prestation" ADD CONSTRAINT "Prestation_prix_check" CHECK ("prix" >= 0);
ALTER TABLE "Programme" ADD CONSTRAINT "Programme_frais_check" CHECK ("frais" >= 0);

-- Numéros de version et de tentative
ALTER TABLE "Document" ADD CONSTRAINT "Document_version_check" CHECK ("version" >= 0);
ALTER TABLE "Visa" ADD CONSTRAINT "Visa_tentative_check" CHECK ("tentative" >= 1);

