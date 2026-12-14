ALTER TABLE "GoalContribution" ADD COLUMN "accountId" TEXT;
CREATE INDEX "GoalContribution_accountId_idx" ON "GoalContribution"("accountId");
ALTER TABLE "GoalContribution" ADD CONSTRAINT "GoalContribution_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
