-- CreateTable
CREATE TABLE "ContenuSite" (
    "cle" TEXT NOT NULL,
    "valeur" TEXT NOT NULL,
    "dateModification" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContenuSite_pkey" PRIMARY KEY ("cle")
);

-- CreateTable
CREATE TABLE "Temoignage" (
    "id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "destination" TEXT,
    "texte" TEXT NOT NULL,
    "accord" TIMESTAMP(3),
    "publie" BOOLEAN NOT NULL DEFAULT false,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Temoignage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Temoignage_publie_ordre_idx" ON "Temoignage"("publie", "ordre");


-- Un témoignage ne peut être publié qu'avec l'accord de la personne (écrit à la main : Prisma ne gère pas les CHECK).
ALTER TABLE "Temoignage" ADD CONSTRAINT "Temoignage_publie_exige_accord" CHECK (NOT "publie" OR "accord" IS NOT NULL);
