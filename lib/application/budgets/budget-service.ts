import { CategoryKind, Direction, PrismaClient, TransactionStatus, TransactionType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { calculateBudgetProgress } from "@/lib/finance/budgets";
import { budgetSchema } from "@/lib/validators/budget.schema";

export class BudgetServiceError extends Error { constructor() { super("Recurso nao encontrado."); } }
export function createBudgetService(client: PrismaClient = prisma) { return {
  upsert: async (input: { userId: string; categoryId: string; month: string; limit: number }) => {
    const data = budgetSchema.parse(input); const category = await client.category.findFirst({ where: { id: data.categoryId, userId: input.userId, isActive: true, kind: CategoryKind.EXPENSE } });
    if (!category) throw new BudgetServiceError();
    return client.budget.upsert({ where: { userId_categoryId_month: { userId: input.userId, categoryId: data.categoryId, month: data.month } }, create: { userId: input.userId, ...data }, update: { limit: data.limit } });
  },
  remove: async (input: { userId: string; budgetId: string }) => { const result = await client.budget.deleteMany({ where: { id: input.budgetId, userId: input.userId } }); if (result.count !== 1) throw new BudgetServiceError(); },
  list: async (userId: string, month: string, accountIds?: string[]) => {
    const budgets = await client.budget.findMany({ where: { userId, month }, include: { category: true } });
    const actuals = await client.transaction.groupBy({ by: ["categoryId"], where: { userId, ...(accountIds ? { accountId: { in: accountIds } } : {}), competenceMonth: month, status: TransactionStatus.CONFIRMED, type: TransactionType.EXPENSE, direction: Direction.OUT, isTransfer: false, isInvestment: false, isGoalContribution: false, deletedAt: null }, _sum: { amount: true } });
    return budgets.map((budget) => ({ ...budget, progress: calculateBudgetProgress(budget.limit, actuals.find((item) => item.categoryId === budget.categoryId)?._sum.amount || 0) }));
  },
}; }
