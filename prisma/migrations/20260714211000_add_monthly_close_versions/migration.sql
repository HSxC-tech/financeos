CREATE TABLE "MonthlyCloseVersion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "sourceFingerprint" TEXT NOT NULL,
    "snapshotData" JSONB NOT NULL,
    "reportData" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MonthlyCloseVersion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MonthlyCloseVersion_userId_month_version_key" ON "MonthlyCloseVersion"("userId", "month", "version");
CREATE INDEX "MonthlyCloseVersion_userId_month_sourceFingerprint_idx" ON "MonthlyCloseVersion"("userId", "month", "sourceFingerprint");
ALTER TABLE "MonthlyCloseVersion" ADD CONSTRAINT "MonthlyCloseVersion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "AppUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
