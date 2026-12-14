-- AlterTable
ALTER TABLE "Prestation" ADD COLUMN     "acompte" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CompteurNumeroFacture" (
    "annee" INTEGER NOT NULL,
    "dernier" INTEGER NOT NULL,

    CONSTRAINT "CompteurNumeroFacture_pkey" PRIMARY KEY ("annee")
);

