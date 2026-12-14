-- AlterEnum
DO $$ BEGIN
    ALTER TYPE "TransactionType" ADD VALUE 'DEBT_PAYMENT';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "DebtMethod" AS ENUM ('MANUAL', 'PRICE', 'SAC');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "DebtStatus" AS ENUM ('ACTIVE', 'PAID', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "DebtAccount" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "householdId" TEXT,
    "ownerUserId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "creditor" TEXT NOT NULL,
    "initialPrincipal" DECIMAL(14,2) NOT NULL,
    "currentPrincipal" DECIMAL(14,2) NOT NULL,
    "monthlyInterestRate" DECIMAL(5,4),
    "method" "DebtMethod" NOT NULL DEFAULT 'MANUAL',
    "startDate" TIMESTAMP(3) NOT NULL,
    "status" "DebtStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DebtAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "DebtInstallment" (
    "id" TEXT NOT NULL,
    "debtAccountId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "principal" DECIMAL(14,2) NOT NULL,
    "interest" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "penalty" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "fee" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paid" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DebtInstallment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "FinancialCommitment" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "householdId" TEXT,
    "ownerUserId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "direction" "Direction" NOT NULL DEFAULT 'OUT',
    "amount" DECIMAL(14,2) NOT NULL,
    "cadence" "RecurrenceCadence" NOT NULL DEFAULT 'MONTHLY',
    "nextDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "categoryId" TEXT,
    "status" "RecurrenceStatus" NOT NULL DEFAULT 'CONFIRMED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialCommitment_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "debtAccountId" TEXT,
ADD COLUMN IF NOT EXISTS "principalAmount" DECIMAL(14,2),
ADD COLUMN IF NOT EXISTS "financialChargeAmount" DECIMAL(14,2);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "DebtAccount_scopeKey_status_idx" ON "DebtAccount"("scopeKey", "status");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "DebtInstallment_debtAccountId_number_key" ON "DebtInstallment"("debtAccountId", "number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "DebtInstallment_debtAccountId_paid_idx" ON "DebtInstallment"("debtAccountId", "paid");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "FinancialCommitment_scopeKey_status_idx" ON "FinancialCommitment"("scopeKey", "status");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_debtAccountId_fkey" FOREIGN KEY ("debtAccountId") REFERENCES "DebtAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "DebtInstallment" ADD CONSTRAINT "DebtInstallment_debtAccountId_fkey" FOREIGN KEY ("debtAccountId") REFERENCES "DebtAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
