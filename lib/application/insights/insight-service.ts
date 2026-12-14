import { PrismaClient, RecurrenceStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getScopeKey, ScopeContext } from "@/lib/application/merchants/merchant-service";
import { MoneyLeakInsight, InsightInputTransaction } from "./types";
import {
  evaluateGrowth,
  evaluateSmallFrequent,
  evaluateFinancialCharge,
  evaluateConfirmedRecurrence,
} from "./money-leak-engine";

export function createInsightService(client: PrismaClient = prisma) {
  return {
    getMoneyLeakInsights: async (
      scope: ScopeContext,
      currentRange: { start: Date; end: Date }
    ): Promise<MoneyLeakInsight[]> => {
      const scopeKey = getScopeKey(scope);

      // 1. Transações do período atual
      const currentTransactions = await client.transaction.findMany({
        where: {
          userId: scope.userId,
          deletedAt: null,
          isTransfer: false,
          isRefund: false,
          isInvestment: false,
          isGoalContribution: false,
          date: { gte: currentRange.start, lte: currentRange.end },
        },
        include: {
          category: {
            include: { expenseProfile: true },
          },
          merchant: {
            include: { expenseProfile: true },
          },
        },
      });

      // Mapear para InsightInputTransaction com flag de financialCharge
      const mappedCurrent: InsightInputTransaction[] = currentTransactions.map((t) => {
        const financialCharge =
          Boolean(t.merchant?.expenseProfile?.financialCharge) ||
          Boolean(t.category?.expenseProfile?.financialCharge);
        return {
          id: t.id,
          date: t.date,
          amountCents: Math.round(Number(t.amount.toString()) * 100),
          categoryId: t.categoryId,
          categoryName: t.category?.name || "Sem categoria",
          merchantId: t.merchantId,
          merchantName: t.merchant?.name || t.merchantName || t.description,
          financialCharge,
        };
      });

      const insights: MoneyLeakInsight[] = [];

      // 2. Pequenos gastos frequentes
      const sfInsight = evaluateSmallFrequent(mappedCurrent);
      if (sfInsight) insights.push(sfInsight);

      // 3. Encargos financeiros
      const fcInsight = evaluateFinancialCharge(mappedCurrent);
      if (fcInsight) insights.push(fcInsight);

      // 4. Crescimento por categoria (comparando com os 60 dias anteriores)
      const baselineStart = new Date(currentRange.start);
      baselineStart.setDate(baselineStart.getDate() - 60);

      const baselineTransactions = await client.transaction.findMany({
        where: {
          userId: scope.userId,
          deletedAt: null,
          isTransfer: false,
          isRefund: false,
          isInvestment: false,
          isGoalContribution: false,
          date: { gte: baselineStart, lt: currentRange.start },
        },
        include: { category: true },
      });

      const categoryCurrentMap = new Map<string, { name: string; cents: number; ids: string[] }>();
      for (const t of mappedCurrent) {
        const catName = t.categoryName || "Sem categoria";
        const cur = categoryCurrentMap.get(catName) || { name: catName, cents: 0, ids: [] };
        cur.cents += t.amountCents;
        cur.ids.push(t.id);
        categoryCurrentMap.set(catName, cur);
      }

      const categoryBaselineMap = new Map<string, number>();
      for (const t of baselineTransactions) {
        const catName = t.category?.name || "Sem categoria";
        const cur = categoryBaselineMap.get(catName) || 0;
        categoryBaselineMap.set(catName, cur + Math.round(Number(t.amount.toString()) * 100));
      }

      for (const [catName, cur] of categoryCurrentMap) {
        const totalBaseline = categoryBaselineMap.get(catName) || 0;
        const monthlyBaselineCents = Math.round(totalBaseline / 2); // 60 dias = 2 meses de baseline

        const growth = evaluateGrowth({
          categoryName: catName,
          currentCents: cur.cents,
          baselineCents: monthlyBaselineCents,
          baselineDays: 60,
          transactionIds: cur.ids,
        });

        if (growth) insights.push(growth);
      }

      // 5. Recorrências confirmadas
      const confirmedPatterns = await client.recurrencePattern.findMany({
        where: {
          scopeKey,
          status: RecurrenceStatus.CONFIRMED,
        },
        include: { merchant: true },
      });

      for (const pattern of confirmedPatterns) {
        const merchantName = pattern.merchant?.name || "Assinatura";
        const evidenceIds = Array.isArray(pattern.evidenceTransactionIds)
          ? (pattern.evidenceTransactionIds as string[])
          : [];
        const recInsight = evaluateConfirmedRecurrence({
          merchantName,
          monthlyMedianCents: Math.round(Number(pattern.medianAmount.toString()) * 100),
          transactionIds: evidenceIds,
        });
        insights.push(recInsight);
      }

      return insights;
    },
  };
}
