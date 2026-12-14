import { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { calculateGoalProgress } from "@/lib/finance/goals";
import { contributionSchema, goalSchema } from "@/lib/validators/goal.schema";

export class GoalServiceError extends Error { constructor() { super("Recurso nao encontrado."); } }
export function createGoalService(client: PrismaClient = prisma) { return {
  create: async (input: { userId: string; name: string; targetAmount: number; targetDate?: Date | null }) => client.goal.create({ data: { userId: input.userId, ...goalSchema.parse(input) } }),
  contribute: async (input: { userId: string; goalId: string; accountId?: string | null; amount: number; date: Date; notes?: string | null }) => client.$transaction(async (tx) => { const data = contributionSchema.parse(input); const goal = await tx.goal.findFirst({ where: { id: data.goalId, userId: input.userId, isActive: true } }); if (!goal || (data.accountId && !(await tx.account.findFirst({ where: { id: data.accountId, userId: input.userId, isActive: true, deletedAt: null } })))) throw new GoalServiceError(); const contribution = await tx.goalContribution.create({ data }); const total = await tx.goalContribution.aggregate({ where: { goalId: goal.id }, _sum: { amount: true } }); const updated = await tx.goal.update({ where: { id: goal.id }, data: { currentAmount: total._sum.amount || 0 } }); await tx.auditLog.create({ data: { userId: input.userId, entityType: "goal", entityId: goal.id, action: "contribution", afterJson: { contributionId: contribution.id, amount: data.amount, accountId: data.accountId } } }); return { contribution, goal: updated }; }),
  list: async (userId: string, accountIds?: string[]) => { const goals = await client.goal.findMany({ where: { userId }, include: { contributions: accountIds ? { where: { accountId: { in: accountIds } } } : true }, orderBy: { createdAt: "desc" } }); return goals.map((goal) => ({ ...goal, progress: calculateGoalProgress(goal.targetAmount, goal.contributions) })); },
}; }
