import assert from "node:assert/strict";
import test from "node:test";
import { AccountType, CategoryKind, Direction, TransactionStatus, TransactionType } from "@prisma/client";
import { AnalyticsService } from "@/lib/analytics/service";
import { prisma } from "@/lib/db/prisma";

test("AnalyticsService cria relatorio filtrado sem contar transferencias", async () => {
  const userId = "test-user-analytics-reports";
  const accountId = "test-account-analytics-reports";
  const categoryId = "test-category-analytics-reports";
  try {
    await prisma.appUser.create({ data: { id: userId, email: "analytics-reports@example.com", name: "Analytics Reports" } });
    await prisma.account.create({ data: { id: accountId, userId, name: "Conta de teste", type: AccountType.CHECKING, currency: "BRL", initialBalance: 0, currentBalance: 0 } });
    await prisma.category.create({ data: { id: categoryId, userId, name: "Alimentacao", kind: CategoryKind.EXPENSE } });
    await prisma.transaction.createMany({ data: [
      { id: "report-expense-1", userId, accountId, categoryId, amount: 30, currency: "BRL", date: new Date("2026-06-03T12:00:00.000Z"), competenceMonth: "2026-06", description: "Mercado", displayDescription: "Mercado Central", type: TransactionType.EXPENSE, direction: Direction.OUT, status: TransactionStatus.CONFIRMED, source: "manual" },
      { id: "report-expense-2", userId, accountId, categoryId, amount: 20, currency: "BRL", date: new Date("2026-06-04T12:00:00.000Z"), competenceMonth: "2026-06", description: "Mercado", displayDescription: "Mercado Central", type: TransactionType.EXPENSE, direction: Direction.OUT, status: TransactionStatus.CONFIRMED, source: "manual" },
      { id: "report-transfer", userId, accountId, amount: 500, currency: "BRL", date: new Date("2026-06-05T12:00:00.000Z"), competenceMonth: "2026-06", description: "Transferencia", type: TransactionType.TRANSFER, direction: Direction.OUT, status: TransactionStatus.CONFIRMED, isTransfer: true, source: "manual" },
    ] });
    const report = await new AnalyticsService(prisma).getReportsAnalytics({ userId, accountIds: [accountId], startDate: "2026-06-01", endDate: "2026-06-30", granularity: "monthly", status: TransactionStatus.CONFIRMED });
    assert.deepEqual(report.categories.map((row) => [row.label, row.value, row.transactionCount]), [["Alimentacao", 50, 2]]);
    assert.deepEqual(report.establishments.map((row) => [row.label, row.value, row.transactionCount]), [["Mercado Central", 50, 2]]);
    assert.equal(report.monthlyCategories[0].categories[0].value, 50);
  } finally {
    await prisma.transaction.deleteMany({ where: { userId } });
    await prisma.category.deleteMany({ where: { userId } });
    await prisma.account.deleteMany({ where: { userId } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
  }
});
