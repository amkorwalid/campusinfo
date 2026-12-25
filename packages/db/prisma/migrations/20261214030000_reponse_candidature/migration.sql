-- AlterTable
ALTER TABLE "Candidature" ADD COLUMN     "documentReponseId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "Candidature_documentReponseId_key" ON "Candidature"("documentReponseId");

-- AddForeignKey
ALTER TABLE "Candidature" ADD CONSTRAINT "Candidature_documentReponseId_fkey" FOREIGN KEY ("documentReponseId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

