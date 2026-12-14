-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "ExpenseNecessity" AS ENUM ('ESSENTIAL', 'DISCRETIONARY', 'UNCLASSIFIED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "ExpenseVariability" AS ENUM ('FIXED', 'VARIABLE', 'UNCLASSIFIED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "BudgetCadence" AS ENUM ('WEEKLY', 'MONTHLY');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ExpenseProfile" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "householdId" TEXT,
    "ownerUserId" TEXT NOT NULL,
    "categoryId" TEXT,
    "merchantId" TEXT,
    "necessity" "ExpenseNecessity" NOT NULL DEFAULT 'UNCLASSIFIED',
    "variability" "ExpenseVariability" NOT NULL DEFAULT 'UNCLASSIFIED',
    "financialCharge" BOOLEAN NOT NULL DEFAULT false,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExpenseProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "IncomeProfile" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "householdId" TEXT,
    "ownerUserId" TEXT NOT NULL,
    "sourceCategoryId" TEXT,
    "manualAmount" DECIMAL(14,2),
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncomeProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "BudgetRule" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "householdId" TEXT,
    "ownerUserId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "cadence" "BudgetCadence" NOT NULL DEFAULT 'MONTHLY',
    "fixedAmount" DECIMAL(14,2),
    "percentage" DECIMAL(5,2),
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BudgetRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ExpenseProfile_categoryId_key" ON "ExpenseProfile"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ExpenseProfile_merchantId_key" ON "ExpenseProfile"("merchantId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ExpenseProfile_scopeKey_idx" ON "ExpenseProfile"("scopeKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "IncomeProfile_scopeKey_startsAt_idx" ON "IncomeProfile"("scopeKey", "startsAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BudgetRule_scopeKey_startsAt_idx" ON "BudgetRule"("scopeKey", "startsAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BudgetRule_categoryId_startsAt_idx" ON "BudgetRule"("categoryId", "startsAt");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "ExpenseProfile" ADD CONSTRAINT "ExpenseProfile_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "ExpenseProfile" ADD CONSTRAINT "ExpenseProfile_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "IncomeProfile" ADD CONSTRAINT "IncomeProfile_sourceCategoryId_fkey" FOREIGN KEY ("sourceCategoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "BudgetRule" ADD CONSTRAINT "BudgetRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
