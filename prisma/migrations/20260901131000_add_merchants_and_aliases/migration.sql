-- CreateTable
CREATE TABLE IF NOT EXISTS "Merchant" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "householdId" TEXT,
    "ownerUserId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Merchant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "MerchantAlias" (
    "id" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,

    CONSTRAINT "MerchantAlias_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "merchantId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Merchant_householdId_idx" ON "Merchant"("householdId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Merchant_scopeKey_name_key" ON "Merchant"("scopeKey", "name");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "MerchantAlias_scopeKey_normalized_key" ON "MerchantAlias"("scopeKey", "normalized");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Transaction_merchantId_idx" ON "Transaction"("merchantId");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "MerchantAlias" ADD CONSTRAINT "MerchantAlias_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
