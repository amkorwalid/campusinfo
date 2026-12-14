-- CreateEnum
CREATE TYPE "TypeJeton" AS ENUM ('ACTIVATION', 'REINITIALISATION', 'INVITATION');

-- CreateTable
CREATE TABLE "JetonCompte" (
    "id" UUID NOT NULL,
    "type" "TypeJeton" NOT NULL,
    "empreinte" TEXT NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateExpiration" TIMESTAMP(3) NOT NULL,
    "dateUtilisation" TIMESTAMP(3),
    "utilisateurId" UUID NOT NULL,

    CONSTRAINT "JetonCompte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionUtilisateur" (
    "id" UUID NOT NULL,
    "empreinte" TEXT NOT NULL,
    "famille" UUID NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateExpiration" TIMESTAMP(3) NOT NULL,
    "dateRevocation" TIMESTAMP(3),
    "utilisateurId" UUID NOT NULL,

    CONSTRAINT "SessionUtilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompteurReferenceDossier" (
    "annee" INTEGER NOT NULL,
    "dernier" INTEGER NOT NULL,

    CONSTRAINT "CompteurReferenceDossier_pkey" PRIMARY KEY ("annee")
);

-- CreateIndex
CREATE UNIQUE INDEX "JetonCompte_empreinte_key" ON "JetonCompte"("empreinte");

-- CreateIndex
CREATE INDEX "JetonCompte_utilisateurId_type_idx" ON "JetonCompte"("utilisateurId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "SessionUtilisateur_empreinte_key" ON "SessionUtilisateur"("empreinte");

-- CreateIndex
CREATE INDEX "SessionUtilisateur_utilisateurId_idx" ON "SessionUtilisateur"("utilisateurId");

-- CreateIndex
CREATE INDEX "SessionUtilisateur_famille_idx" ON "SessionUtilisateur"("famille");

-- AddForeignKey
ALTER TABLE "JetonCompte" ADD CONSTRAINT "JetonCompte_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionUtilisateur" ADD CONSTRAINT "SessionUtilisateur_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;
