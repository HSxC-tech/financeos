-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "RecurrenceCadence" AS ENUM ('WEEKLY', 'MONTHLY');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "RecurrenceStatus" AS ENUM ('CANDIDATE', 'CONFIRMED', 'REJECTED', 'PAUSED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "RecurrencePattern" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "householdId" TEXT,
    "ownerUserId" TEXT NOT NULL,
    "merchantId" TEXT,
    "cadence" "RecurrenceCadence" NOT NULL,
    "status" "RecurrenceStatus" NOT NULL DEFAULT 'CANDIDATE',
    "medianAmount" DECIMAL(14,2) NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "evidenceTransactionIds" JSONB NOT NULL,
    "nextExpectedDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurrencePattern_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "RecurrencePattern_scopeKey_status_idx" ON "RecurrencePattern"("scopeKey", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "RecurrencePattern_merchantId_idx" ON "RecurrencePattern"("merchantId");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "RecurrencePattern" ADD CONSTRAINT "RecurrencePattern_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
