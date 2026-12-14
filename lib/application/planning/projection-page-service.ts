import type { PrismaClient } from "@prisma/client";
import { AccountType, RecurrenceStatus, Direction } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { competenceMonthFromDate } from "@/lib/finance/dates";
import {
  buildForecastPlan,
  buildMonthlyForecast,
  financeDay,
  toCents,
  type ForecastRealizedTransaction,
  type ForecastPlannedItem,
  type MonthlyForecast,
  type ForecastInput,
} from "./monthly-forecast-service";
import {
  buildIncomeForecast,
  type IncomeProfileInput,
  type IncomeCommitmentInput,
  type IncomeHistoryTransaction,
} from "./income-forecast-builder";
import {
  buildExpenseForecast,
  type ExpenseCommitmentInput,
  type ExpenseCommitmentStatus,
  type RecurrenceInput,
  type CreditCardInstallmentInput,
  type DebtInstallmentInput,
} from "./expense-forecast-builder";
import {
  buildHistoricalExpenseRange,
  type ExpenseHistoryTransaction,
  type RealizedCategoryTotal,
} from "./historical-expense-forecast-builder";
import type { PurchaseForecastSnapshot } from "./purchase-simulation";
import { sumProjectionAccountBalances } from "./projection-account-balance";

export type ProjectionResult = {
  months: MonthlyForecast[];
  lowBalanceMonths: MonthlyForecast[];
  highBalanceMonths: MonthlyForecast[];
  rangeUnavailable: boolean;
  rangeUnavailableMessage?: string;
  purchaseSnapshot: PurchaseForecastSnapshot;
  currentMonth: string;
  cutoffDate: string;
  accountsCount: number;
};

type DecimalField = { toNumber: () => number; toString: () => string };

function safeAddCents(left: number, right: number): number {
  const total = left + right;
  if (!Number.isSafeInteger(total)) throw new Error("Saldo projetado excedeu a faixa segura de centavos.");
  return total;
}

export async function loadProjectionData(input: {
  client?: PrismaClient;
  userId: string;
  accountIds?: string[];
}): Promise<ProjectionResult> {
  const client = input.client ?? prisma;

  let resolvedAccountIds: string[];
  try {
    resolvedAccountIds = input.accountIds
      ? await resolveAccountScope(client, { userId: input.userId, accountIds: input.accountIds })
      : await resolveAccountScope(client, { userId: input.userId });
  } catch {
    resolvedAccountIds = [];
  }

  const now = new Date();
  const asOfDate = now.toISOString();
  const cutoffDate = now.toISOString();
  const currentMonth = competenceMonthFromDate(now);
  const plan = buildForecastPlan({ asOfDate, cutoffDate, openingBalanceCents: 0 });
  const horizonMonths = plan.months;
  const horizonSet = new Set<string>(horizonMonths);

  const historyMonths = [
    monthOffset(currentMonth, -3),
    monthOffset(currentMonth, -2),
    monthOffset(currentMonth, -1),
  ];
  const allRelevantMonths = [...new Set([...historyMonths, ...horizonMonths])].sort();

  const [
    accounts,
    transactions,
    incomeProfiles,
    commitments,
    recurrences,
    cardInstallments,
    debtInstallments,
    invoices,
  ] = await Promise.all([
    client.account.findMany({
      where: {
        userId: input.userId,
        id: { in: resolvedAccountIds },
        isActive: true,
        deletedAt: null,
        currency: "BRL",
        type: { not: AccountType.CREDIT_CARD },
      },
      select: { id: true, name: true, type: true, currentBalance: true },
    }),
    client.transaction.findMany({
      where: {
        userId: input.userId,
        accountId: { in: resolvedAccountIds },
        deletedAt: null,
        currency: "BRL",
        date: {
          gte: new Date(`${allRelevantMonths[0]}-01T00:00:00.000Z`),
          lt: new Date(`${monthOffset(allRelevantMonths[allRelevantMonths.length - 1], 1)}-01T00:00:00.000Z`),
        },
      },
      select: {
        id: true,
        accountId: true,
        categoryId: true,
        type: true,
        direction: true,
        amount: true,
        currency: true,
        date: true,
        description: true,
        displayDescription: true,
        status: true,
        isTransfer: true,
        isInvestment: true,
        isGoalContribution: true,
        isRefund: true,
        deletedAt: true,
        category: { select: { id: true, name: true } },
        creditCardPurchase: { select: { id: true } },
      },
    }),
    client.incomeProfile.findMany({
      where: {
        ownerUserId: input.userId,
        startsAt: { lt: new Date(`${monthOffset(horizonMonths[horizonMonths.length - 1], 1)}-01T00:00:00.000Z`) },
        OR: [{ endsAt: null }, { endsAt: { gte: new Date(`${currentMonth}-01T00:00:00.000Z`) } }],
      },
    }),
    client.financialCommitment.findMany({
      where: { ownerUserId: input.userId, status: RecurrenceStatus.CONFIRMED },
    }),
    client.recurrencePattern.findMany({
      where: {
        ownerUserId: input.userId,
        status: RecurrenceStatus.CONFIRMED,
        nextExpectedDate: { not: null },
      },
      include: { merchant: { select: { name: true } } },
    }),
    client.creditCardInstallment.findMany({
      where: {
        purchase: {
          transaction: {
            userId: input.userId,
            accountId: { in: resolvedAccountIds },
          },
        },
        invoiceMonth: { in: Array.from(horizonSet) },
      },
      include: {
        purchase: {
          include: {
            transaction: { select: { id: true, accountId: true, merchantName: true } },
          },
        },
      },
    }),
    client.debtInstallment.findMany({
      where: {
        debtAccount: { ownerUserId: input.userId },
        dueDate: {
          gte: new Date(`${currentMonth}-01T00:00:00.000Z`),
          lt: new Date(`${monthOffset(horizonMonths[horizonMonths.length - 1], 1)}-01T00:00:00.000Z`),
        },
        paid: false,
      },
      include: { debtAccount: { select: { id: true, name: true } } },
    }),
    client.creditCardInvoice.findMany({
      where: {
        month: { in: Array.from(horizonSet) },
        account: { userId: input.userId, id: { in: resolvedAccountIds } },
      },
      select: { id: true, month: true, accountId: true, dueDate: true },
    }),
  ]);

  const canonicalBalanceCents = sumCurrentBalances(accounts);

  const cardTxIds = new Set<string>(transactions.filter((t) => t.creditCardPurchase).map((t) => t.id));
  for (const ci of cardInstallments) {
    const txId = ci.purchase?.transaction?.id;
    if (txId) cardTxIds.add(txId);
  }

  const openingBalanceCents = safeAddCents(
    canonicalBalanceCents,
    -computeCurrentMonthCashImpact(transactions, currentMonth, cutoffDate, cardTxIds),
  );

  const forecastRealized = toForecastRealized(transactions, cardTxIds);

  const incomeProfilesInput: IncomeProfileInput[] = incomeProfiles.map((p) => ({
    id: p.id,
    startsAt: p.startsAt,
    endsAt: p.endsAt,
    manualAmount: p.manualAmount,
    sourceCategoryId: p.sourceCategoryId,
  }));

  const incomeCommitmentsInput: IncomeCommitmentInput[] = commitments
    .filter((c) => c.direction === Direction.IN)
    .map((c) => ({
      id: c.id,
      name: c.name,
      direction: c.direction as "IN" | "OUT" | "NEUTRAL",
      amount: c.amount,
      cadence: c.cadence as "WEEKLY" | "MONTHLY",
      nextDate: c.nextDate,
      endDate: c.endDate,
      categoryId: c.categoryId,
      status: c.status as "CONFIRMED" | "CANDIDATE" | "PAUSED" | "REJECTED",
    }));

  const expenseCommitmentsInput: ExpenseCommitmentInput[] = commitments
    .filter((c) => c.direction === Direction.OUT)
    .map((c) => ({
      id: c.id,
      name: c.name,
      amount: c.amount,
      cadence: c.cadence as "WEEKLY" | "MONTHLY",
      nextDate: c.nextDate,
      endDate: c.endDate,
      categoryId: c.categoryId,
      status: c.status as ExpenseCommitmentStatus,
      direction: c.direction as "IN" | "OUT",
    }));

  const recurrencesInput: RecurrenceInput[] = recurrences.map((r) => ({
    id: r.id,
    merchantName: r.merchant?.name ?? null,
    medianAmount: r.medianAmount,
    cadence: r.cadence as "WEEKLY" | "MONTHLY",
    confidence: r.confidence,
    nextExpectedDate: r.nextExpectedDate,
    status: r.status as ExpenseCommitmentStatus,
  }));

  const invoiceDueMap = new Map<string, Date>();
  for (const inv of invoices) {
    invoiceDueMap.set(`${inv.accountId}:${inv.month}`, inv.dueDate);
  }

  const cardInstallmentsInput: CreditCardInstallmentInput[] = cardInstallments.map((ci) => {
    const tx = ci.purchase?.transaction;
    const invoiceDueDate = tx ? invoiceDueMap.get(`${tx.accountId}:${ci.invoiceMonth}`) : null;
    return {
      installmentId: ci.id,
      purchaseId: ci.purchaseId,
      number: ci.number,
      amount: ci.amount,
      invoiceMonth: ci.invoiceMonth,
      invoiceDueDate: invoiceDueDate ?? null,
      merchantName: tx?.merchantName ?? null,
    };
  });

  const debtInstallmentsInput: DebtInstallmentInput[] = debtInstallments.map((di) => ({
    installmentId: di.id,
    debtAccountId: di.debtAccount.id,
    debtAccountName: di.debtAccount.name,
    number: di.number,
    dueDate: di.dueDate,
    principal: di.principal,
    interest: di.interest,
    penalty: di.penalty,
    fee: di.fee,
    paid: di.paid,
  }));

  const incomeHistoryTx: IncomeHistoryTransaction[] = transactions.map((t) => ({
    id: t.id,
    date: t.date.toISOString(),
    amount: t.amount,
    categoryId: t.categoryId,
    direction: t.direction as "IN" | "OUT" | "NEUTRAL",
    type: t.type,
    status: t.status ?? null,
    currency: t.currency ?? undefined,
    isTransfer: t.isTransfer,
    isInvestment: t.isInvestment,
    isGoalContribution: t.isGoalContribution,
    isRefund: t.isRefund,
    deletedAt: t.deletedAt?.toISOString() ?? null,
  }));

  const expenseHistoryTx: ExpenseHistoryTransaction[] = transactions.map((t) => ({
    id: t.id,
    date: t.date.toISOString(),
    amount: t.amount,
    categoryId: t.categoryId,
    categoryName: t.category?.name ?? undefined,
    direction: t.direction as "IN" | "OUT" | "NEUTRAL",
    type: t.type,
    status: t.status ?? null,
    currency: t.currency ?? undefined,
    isTransfer: t.isTransfer,
    isInvestment: t.isInvestment,
    isGoalContribution: t.isGoalContribution,
    isRefund: t.isRefund,
    deletedAt: t.deletedAt?.toISOString() ?? null,
  }));

  const incomeResult = buildIncomeForecast({
    asOfDate,
    cutoffDate,
    profiles: incomeProfilesInput,
    commitments: incomeCommitmentsInput,
    transactions: incomeHistoryTx,
    historyMonthsAvailable: historyMonths,
  });

  const realizedTotalsByCategory = computeRealizedTotalsByCategory(transactions, currentMonth, cutoffDate);

  const historicalExpenseResult = buildHistoricalExpenseRange({
    asOfDate,
    cutoffDate,
    transactions: expenseHistoryTx,
    realizedTotalsByCategory,
    historyMonthsAvailable: historyMonths,
  });

  const expenseResult = buildExpenseForecast({
    asOfDate,
    cutoffDate,
    commitments: expenseCommitmentsInput,
    recurrences: recurrencesInput,
    creditCardInstallments: cardInstallmentsInput,
    debtInstallments: debtInstallmentsInput,
  });

  const allPlannedItems: ForecastPlannedItem[] = [
    ...incomeResult,
    ...historicalExpenseResult.baseItems,
    ...expenseResult.plannedItems,
  ].sort((a, b) => a.month.localeCompare(b.month) || a.id.localeCompare(b.id));

  const forecastInput: ForecastInput = {
    asOfDate,
    cutoffDate,
    openingBalanceCents,
    realizedTransactions: forecastRealized,
    plannedItems: allPlannedItems,
  };

  const months = buildMonthlyForecast(forecastInput);

  const nonHistoricalItems = allPlannedItems.filter((item) => item.source !== "HISTORICAL_ESTIMATE");
  const lowBalancePlannedItems = [...nonHistoricalItems, ...historicalExpenseResult.lowBalanceItems];
  const highBalancePlannedItems = [...nonHistoricalItems, ...historicalExpenseResult.highBalanceItems];
  const lowBalanceMonths = historicalExpenseResult.unavailable
    ? []
    : buildMonthlyForecast({ ...forecastInput, plannedItems: lowBalancePlannedItems });
  const highBalanceMonths = historicalExpenseResult.unavailable
    ? []
    : buildMonthlyForecast({ ...forecastInput, plannedItems: highBalancePlannedItems });
  const engineInput = {
    asOfDate: forecastInput.asOfDate,
    cutoffDate: forecastInput.cutoffDate,
    openingBalanceCents: forecastInput.openingBalanceCents,
    realizedTransactions: forecastInput.realizedTransactions,
  };
  const purchaseSnapshot: PurchaseForecastSnapshot = {
    engineInput,
    horizonMonths,
    accountsCount: accounts.length,
    basePlannedItems: allPlannedItems,
    lowBalancePlannedItems,
    highBalancePlannedItems,
    rangeAvailable: !historicalExpenseResult.unavailable,
  };

  return {
    months,
    lowBalanceMonths,
    highBalanceMonths,
    rangeUnavailable: historicalExpenseResult.unavailable,
    rangeUnavailableMessage: historicalExpenseResult.unavailableMessage,
    purchaseSnapshot,
    currentMonth,
    cutoffDate,
    accountsCount: accounts.length,
  };
}

function monthOffset(month: string, offset: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function sumCurrentBalances(accounts: { currentBalance: DecimalField }[]): number {
  return sumProjectionAccountBalances(accounts);
}

function computeCurrentMonthCashImpact(
  transactions: Array<{
    id: string;
    date: Date;
    direction: string;
    type: string;
    status: string | null;
    currency: string | null;
    isTransfer: boolean;
    deletedAt: Date | null;
    amount: DecimalField;
  }>,
  currentMonth: string,
  cutoffDate: string,
  cardTxIds: Set<string>,
): number {
  const cutoffDay = financeDay(cutoffDate);
  let impact = 0;
  for (const tx of transactions) {
    if (competenceMonthFromDate(tx.date) !== currentMonth) continue;
    if (tx.deletedAt) continue;
    if (tx.isTransfer) continue;
    if (tx.status && tx.status !== "CONFIRMED") continue;
    if (tx.currency && tx.currency !== "BRL") continue;
    if (financeDay(tx.date) > cutoffDay) continue;
    if (cardTxIds.has(tx.id)) continue;
    const amountCents = toCents(tx.amount);
    if (tx.direction === "IN") impact = safeAddCents(impact, amountCents);
    else if (tx.direction === "OUT") impact = safeAddCents(impact, -amountCents);
  }
  return impact;
}

function toForecastRealized(
  transactions: Array<{
    id: string;
    date: Date;
    amount: DecimalField;
    direction: "IN" | "OUT" | "NEUTRAL";
    type: string;
    status: string | null;
    currency: string | null;
    displayDescription: string | null;
    description: string | null;
    deletedAt: Date | null;
    isTransfer: boolean;
    isInvestment: boolean;
    isGoalContribution: boolean;
    isRefund: boolean;
  }>,
  cardTxIds: Set<string>,
): ForecastRealizedTransaction[] {
  return transactions.map((t) => ({
    id: t.id,
    date: t.date.toISOString(),
    amount: t.amount.toString(),
    direction: t.direction,
    type: t.type,
    status: t.status ?? null,
    currency: t.currency ?? undefined,
    description: t.displayDescription ?? t.description,
    deletedAt: t.deletedAt?.toISOString() ?? null,
    isTransfer: t.isTransfer,
    isInvestment: t.isInvestment,
    isGoalContribution: t.isGoalContribution,
    isRefund: t.isRefund,
    cashImpactCents: cardTxIds.has(t.id) ? 0 : undefined,
  }));
}

function computeRealizedTotalsByCategory(
  transactions: Array<{
    id: string;
    date: Date;
    type: string;
    status: string | null;
    currency: string | null;
    isTransfer: boolean;
    isInvestment: boolean;
    isGoalContribution: boolean;
    isRefund: boolean;
    deletedAt: Date | null;
    direction: string;
    categoryId: string | null;
    amount: DecimalField;
  }>,
  currentMonth: string,
  cutoffDate: string,
): RealizedCategoryTotal[] {
  const cutoffDay = financeDay(cutoffDate);
  const totalsByCat = new Map<string | null, number>();

  for (const tx of transactions) {
    if (competenceMonthFromDate(tx.date) !== currentMonth) continue;
    if (tx.deletedAt) continue;
    if (tx.currency && tx.currency !== "BRL") continue;
    if (tx.status && tx.status !== "CONFIRMED") continue;
    if (tx.isTransfer || tx.type === "TRANSFER") continue;
    if (tx.isInvestment) continue;
    if (tx.isGoalContribution) continue;
    if (tx.isRefund) continue;
    if (tx.direction !== "OUT" || tx.type !== "EXPENSE") continue;
    if (financeDay(tx.date) > cutoffDay) continue;

    const cents = toCents(tx.amount);
    const catId = tx.categoryId;
    totalsByCat.set(catId, safeAddCents(totalsByCat.get(catId) ?? 0, cents));
  }

  return Array.from(totalsByCat.entries()).map(([categoryId, cents]) => ({
    categoryId: categoryId ?? null,
    month: currentMonth,
    cents,
  }));
}
