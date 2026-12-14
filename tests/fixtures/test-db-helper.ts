import { PrismaClient } from "@prisma/client";

// Get test database URL
export function getTestDatabaseUrl(): string {
  const base = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:55432/financeos_test?schema=public";
  if (!base.includes("financeos_test")) {
    return base.replace(/\/financeos(\?|$)/, "/financeos_test$1");
  }
  return base;
}

export async function resetTestDatabase(): Promise<void> {
  const testDbUrl = getTestDatabaseUrl();
  if (!testDbUrl.includes("financeos_test")) {
    throw new Error("SEGURANÇA: resetTestDatabase só pode ser executado contra 'financeos_test'!");
  }

  const client = getTestPrisma();
  const tables = await client.$queryRawUnsafe<{ table_name: string }[]>(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name != '_prisma_migrations';
  `);

  if (tables.length > 0) {
    const tableNames = tables.map((t) => `"${t.table_name}"`).join(", ");
    await client.$executeRawUnsafe(`TRUNCATE TABLE ${tableNames} CASCADE;`);
  }
}

// Global test client pointing exclusively to financeos_test
let _testPrisma: PrismaClient | null = null;

export function getTestPrisma(): PrismaClient {
  if (!_testPrisma) {
    const url = getTestDatabaseUrl();
    if (!url.includes("financeos_test")) {
      throw new Error("SEGURANÇA: getTestPrisma só pode se conectar ao banco 'financeos_test'!");
    }
    _testPrisma = new PrismaClient({
      datasources: { db: { url } }
    });
  }
  return _testPrisma;
}

// Generate unique test identifier with run prefix
export function createTestId(prefix: string = "test"): string {
  const random = Math.random().toString(36).substring(2, 8);
  return `${prefix}_${Date.now()}_${random}`;
}

// Cleanup tracker for a specific test run
export class TestFixtureTracker {
  private userIds: Set<string> = new Set();
  private householdIds: Set<string> = new Set();
  private accountIds: Set<string> = new Set();
  private categoryIds: Set<string> = new Set();
  private merchantIds: Set<string> = new Set();
  private debtAccountIds: Set<string> = new Set();
  private runId: string;

  constructor(runId?: string) {
    this.runId = runId || createTestId("run");
  }

  get id(): string {
    return this.runId;
  }

  trackUser(id: string): string {
    this.userIds.add(id);
    return id;
  }

  trackHousehold(id: string): string {
    this.householdIds.add(id);
    return id;
  }

  trackAccount(id: string): string {
    this.accountIds.add(id);
    return id;
  }

  trackCategory(id: string): string {
    this.categoryIds.add(id);
    return id;
  }

  trackMerchant(id: string): string {
    this.merchantIds.add(id);
    return id;
  }

  trackDebtAccount(id: string): string {
    this.debtAccountIds.add(id);
    return id;
  }

  async cleanup(): Promise<void> {
    const prisma = getTestPrisma();

    // Cascading deletes through primary roots
    for (const userId of this.userIds) {
      try {
        await prisma.appUser.delete({ where: { id: userId } }).catch(() => null);
      } catch {
        // Ignore if already deleted
      }
    }

    for (const householdId of this.householdIds) {
      try {
        await prisma.household.delete({ where: { id: householdId } }).catch(() => null);
      } catch {
        // Ignore if already deleted
      }
    }

    for (const merchantId of this.merchantIds) {
      try {
        await prisma.merchant.delete({ where: { id: merchantId } }).catch(() => null);
      } catch {
        // Ignore if already deleted
      }
    }

    for (const debtAccountId of this.debtAccountIds) {
      try {
        await prisma.debtAccount.delete({ where: { id: debtAccountId } }).catch(() => null);
      } catch {
        // Ignore if already deleted
      }
    }

    this.userIds.clear();
    this.householdIds.clear();
    this.accountIds.clear();
    this.categoryIds.clear();
    this.merchantIds.clear();
    this.debtAccountIds.clear();
  }
}
