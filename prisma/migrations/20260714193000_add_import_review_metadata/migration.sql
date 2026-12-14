ALTER TABLE "ImportBatch" ADD COLUMN "ignoredRows" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ImportBatch" ADD COLUMN "invalidRows" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ImportBatch" ADD COLUMN "duplicateOverrideRows" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ImportBatch" ADD COLUMN "delimiter" TEXT;
ALTER TABLE "ImportBatch" ADD COLUMN "mappingJson" JSONB;

ALTER TABLE "ImportedTransaction" ADD COLUMN "duplicateReason" TEXT;
ALTER TABLE "ImportedTransaction" ADD COLUMN "isValid" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ImportedTransaction" ADD COLUMN "included" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ImportedTransaction" ADD COLUMN "duplicateOverride" BOOLEAN NOT NULL DEFAULT false;
