ALTER TABLE "MonthlyCloseVersion" ADD COLUMN "scopeKey" TEXT NOT NULL DEFAULT '';
DROP INDEX "MonthlyCloseVersion_userId_month_version_key";
DROP INDEX "MonthlyCloseVersion_userId_month_sourceFingerprint_idx";
CREATE UNIQUE INDEX "MonthlyCloseVersion_userId_month_scopeKey_version_key" ON "MonthlyCloseVersion"("userId", "month", "scopeKey", "version");
CREATE INDEX "MonthlyCloseVersion_userId_month_scopeKey_sourceFingerprint_idx" ON "MonthlyCloseVersion"("userId", "month", "scopeKey", "sourceFingerprint");
