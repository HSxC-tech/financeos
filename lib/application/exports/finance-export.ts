import { PrismaClient } from "@prisma/client";
import { FINANCE_EXPORT_VERSION, FinanceExportV1 } from "./export-schema";

export async function exportUserData(prisma: PrismaClient, userId: string): Promise<FinanceExportV1> {
  const [
    households,
    accounts,
    categories,
    merchants,
    transactions,
    budgets,
    goals,
    recurrencePatterns,
    expenseProfiles,
    creditCards,
    debts,
    commitments,
  ] = await Promise.all([
    prisma.household.findMany({ where: { members: { some: { userId } } } }),
    prisma.account.findMany({ where: { userId, deletedAt: null }, orderBy: { id: "asc" } }),
    prisma.category.findMany({ where: { userId }, orderBy: { id: "asc" } }),
    prisma.merchant.findMany({ where: { ownerUserId: userId }, orderBy: { id: "asc" } }),
    prisma.transaction.findMany({ where: { userId, deletedAt: null }, orderBy: { id: "asc" } }),
    prisma.budgetRule.findMany({ where: { ownerUserId: userId }, orderBy: { id: "asc" } }),
    prisma.goal.findMany({ where: { userId }, orderBy: { id: "asc" } }),
    prisma.recurrencePattern.findMany({ where: { ownerUserId: userId }, orderBy: { id: "asc" } }),
    prisma.expenseProfile.findMany({ where: { ownerUserId: userId }, orderBy: { id: "asc" } }),
    prisma.creditCardProfile.findMany({ where: { account: { userId } }, orderBy: { id: "asc" } }),
    prisma.debtAccount.findMany({ where: { ownerUserId: userId }, orderBy: { id: "asc" } }),
    prisma.financialCommitment.findMany({ where: { ownerUserId: userId }, orderBy: { id: "asc" } }),
  ]);

  const cleanObject = (obj: Record<string, unknown>) => {
    const res: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (/token|secret|password|authorization|api[_-]?key|tokenHash/i.test(k)) continue;
      if (v instanceof Date) {
        res[k] = v.toISOString();
      } else if (v && typeof v === "object" && v !== null && "toFixed" in v && typeof (v as { toFixed: (n: number) => string }).toFixed === "function") {
        res[k] = (v as { toFixed: (n: number) => string }).toFixed(2);
      } else {
        res[k] = v;
      }
    }
    return res;
  };

  return {
    version: FINANCE_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    ownerUserId: userId,
    households: households.map(cleanObject),
    accounts: accounts.map(cleanObject),
    categories: categories.map(cleanObject),
    merchants: merchants.map(cleanObject),
    transactions: transactions.map(cleanObject),
    budgets: budgets.map(cleanObject),
    goals: goals.map(cleanObject),
    recurrencePatterns: recurrencePatterns.map(cleanObject),
    expenseProfiles: expenseProfiles.map(cleanObject),
    creditCards: creditCards.map(cleanObject),
    debts: debts.map(cleanObject),
    commitments: commitments.map(cleanObject),
  };
}
