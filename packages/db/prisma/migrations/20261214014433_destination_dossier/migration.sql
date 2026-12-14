-- AlterTable
ALTER TABLE "Dossier" ADD COLUMN     "paysDestinationId" UUID;

-- AddForeignKey
ALTER TABLE "Dossier" ADD CONSTRAINT "Dossier_paysDestinationId_fkey" FOREIGN KEY ("paysDestinationId") REFERENCES "Pays"("id") ON DELETE SET NULL ON UPDATE CASCADE;
