ALTER TABLE "Transaction"
  ADD COLUMN "history" TEXT,
  ADD COLUMN "rawDescription" TEXT,
  ADD COLUMN "rawHistory" TEXT,
  ADD COLUMN "displayDescription" TEXT,
  ADD COLUMN "balanceAfter" DECIMAL(14,2),
  ADD COLUMN "rawPayload" JSONB;

ALTER TABLE "ImportedTransaction"
  ADD COLUMN "history" TEXT,
  ADD COLUMN "rawDescription" TEXT,
  ADD COLUMN "rawHistory" TEXT,
  ADD COLUMN "displayDescription" TEXT,
  ADD COLUMN "balanceAfter" DECIMAL(14,2),
  ADD COLUMN "rawPayload" JSONB;
