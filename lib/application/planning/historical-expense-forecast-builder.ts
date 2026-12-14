import type { ForecastPlannedItem } from "./monthly-forecast-service";
import { buildForecastPlan, financeDay, toCents } from "./monthly-forecast-service";
import { competenceMonthFromDate } from "@/lib/finance/dates";
import { toMoneyDecimal, type MoneyInput } from "@/lib/finance/canonical-money";
import type { ConflictDiagnosis } from "./expense-forecast-builder";

export type ExpenseHistoryTransaction = {
  id: string;
  date: Date | string;
  amount: MoneyInput;
  categoryId: string | null;
  categoryName?: string | null;
  direction: "IN" | "OUT" | "NEUTRAL";
  type: string;
  status?: string | null;
  currency?: string;
  isTransfer?: boolean;
  isInvestment?: boolean;
  isGoalContribution?: boolean;
  isRefund?: boolean;
  deletedAt?: Date | string | null;
};

export type RealizedCategoryTotal = {
  categoryId: string | null;
  month: string;
  cents: number;
};

export type ConfirmedExpenseReference = {
  id: string;
  categoryId: string | null;
  month: string;
  amountCents: number;
};

export type HistoricalExpenseForecastInput = {
  asOfDate: Date | string;
  cutoffDate?: Date | string;
  transactions: ExpenseHistoryTransaction[];
  realizedTotalsByCategory?: RealizedCategoryTotal[];
  excludedTransactionIds?: string[];
  historyMonthsAvailable?: string[];
  confirmedSources?: ConfirmedExpenseReference[];
};

export type HistoricalExpenseForecastResult = {
  plannedItems: ForecastPlannedItem[];
  diagnoses: ConflictDiagnosis[];
};

export type HistoricalExpenseRangeResult = {
  baseItems: ForecastPlannedItem[];
  lowBalanceItems: ForecastPlannedItem[];
  highBalanceItems: ForecastPlannedItem[];
  diagnoses: ConflictDiagnosis[];
  unavailable: boolean;
  unavailableMessage?: string;
};

type ItemSelector = (values: number[]) => number;

function selectMedianValues(values: number[]): number {
  return median(values);
}

function selectMinValues(values: number[]): number {
  let min = Infinity;
  for (const v of values) if (v < min) min = v;
  return min === Infinity ? 0 : min;
}

function selectMaxValues(values: number[]): number {
  let max = -Infinity;
  for (const v of values) if (v > max) max = v;
  return max === -Infinity ? 0 : max;
}

function buildHistoricalItems(
  months: string[],
  currentMonth: string,
  histories: Map<string, CategoryHistory>,
  realizedByCategoryMonth: Map<string, number>,
  selector: ItemSelector,
): ForecastPlannedItem[] {
  const items: ForecastPlannedItem[] = [];
  for (const month of months) {
    for (const [catKey, history] of histories) {
      const realizedCents = month === currentMonth ? (realizedByCategoryMonth.get(catKey) ?? 0) : 0;
      const values = Array.from(history.monthlyTotals.values());
      const selected = selector(values);
      let amountCents: number;
      if (month === currentMonth) {
        amountCents = Math.max(0, selected - realizedCents);
      } else {
        amountCents = selected;
      }
      if (amountCents <= 0) continue;
      items.push({
        id: `historical-expense:${history.categoryId ?? NO_CATEGORY_ID}:${month}`,
        month,
        label: history.label,
        direction: "OUT",
        amountCents,
        source: "HISTORICAL_ESTIMATE",
        estimated: true,
        confidence: history.confidence,
        bucket: "expense",
      });
    }
  }
  return items.sort((a, b) => a.month.localeCompare(b.month) || a.id.localeCompare(b.id));
}

function buildConfirmedDiagnoses(
  baseItems: ForecastPlannedItem[],
  confirmedSources: ConfirmedExpenseReference[] | undefined,
): ConflictDiagnosis[] {
  const diagnoses: ConflictDiagnosis[] = [];
  const diagnosisKeys = new Set<string>();
  for (const confirmed of confirmedSources ?? []) {
    if (!Number.isSafeInteger(confirmed.amountCents) || confirmed.amountCents < 0) {
      throw new Error("Fonte confirmada deve ter valor inteiro em centavos não negativo.");
    }
    const catKey = categoryIdKey(confirmed.categoryId);
    const historicalItem = baseItems.find(
      (item) => item.month === confirmed.month && item.id === `historical-expense:${catKey}:${confirmed.month}`,
    );
    if (!historicalItem || historicalItem.amountCents !== confirmed.amountCents) continue;
    const diagnosisKey = `${confirmed.id}:${historicalItem.id}`;
    if (diagnosisKeys.has(diagnosisKey)) continue;
    diagnosisKeys.add(diagnosisKey);
    diagnoses.push({
      type: "POSSIBLE_OVERLAP",
      targetId: historicalItem.id,
      duplicateOfId: confirmed.id,
      month: confirmed.month,
      reason:
        "Fonte confirmada e estimativa histórica têm categoria, mês e valor iguais; ambas foram mantidas para revisão, pois só um vínculo explícito permite deduplicar.",
    });
  }
  return diagnoses.sort((a, b) => a.month.localeCompare(b.month) || a.targetId.localeCompare(b.targetId));
}

export function buildHistoricalExpenseRange(
  input: HistoricalExpenseForecastInput,
): HistoricalExpenseRangeResult {
  const asOfDate = financeDay(input.asOfDate);
  const cutoffDay = financeDay(input.cutoffDate ?? input.asOfDate);
  const plan = buildForecastPlan({ asOfDate, cutoffDate: cutoffDay, openingBalanceCents: 0 });
  const currentMonth = plan.currentMonth;
  const historyMonths = resolveHistoryMonths(currentMonth, input.historyMonthsAvailable);

  const excludedIds = new Set(input.excludedTransactionIds ?? []);
  const histories = computeCategoryHistories(historyMonths, input.transactions, cutoffDay, excludedIds);

  const monthsWithExpenses = new Set<string>();
  for (const history of histories.values()) {
    for (const [month, cents] of history.monthlyTotals.entries()) {
      if (cents > 0 && historyMonths.includes(month)) monthsWithExpenses.add(month);
    }
  }

  const realizedByCategoryMonth = new Map<string, number>();
  for (const total of input.realizedTotalsByCategory ?? []) {
    if (total.month !== currentMonth) continue;
    if (!Number.isSafeInteger(total.cents) || total.cents < 0) {
      throw new Error("Total realizado por categoria deve ser centavos inteiros não negativos.");
    }
    const catKey = categoryIdKey(total.categoryId);
    realizedByCategoryMonth.set(catKey, safeAdd(realizedByCategoryMonth.get(catKey) ?? 0, total.cents));
  }

  const baseItems = buildHistoricalItems(plan.months, currentMonth, histories, realizedByCategoryMonth, selectMedianValues);
  const diagnoses = buildConfirmedDiagnoses(baseItems, input.confirmedSources);

  if (monthsWithExpenses.size < 2) {
    return {
      baseItems,
      lowBalanceItems: [],
      highBalanceItems: [],
      diagnoses,
      unavailable: true,
      unavailableMessage: "Histórico insuficiente para calcular a faixa",
    };
  }

  const baseItemIds = new Set(baseItems.map((item) => item.id));
  const lowBalanceItems = buildHistoricalItems(plan.months, currentMonth, histories, realizedByCategoryMonth, selectMaxValues)
    .filter((item) => baseItemIds.has(item.id));
  const highBalanceItems = buildHistoricalItems(plan.months, currentMonth, histories, realizedByCategoryMonth, selectMinValues)
    .filter((item) => baseItemIds.has(item.id));

  return {
    baseItems,
    lowBalanceItems,
    highBalanceItems,
    diagnoses,
    unavailable: false,
  };
}

type ConfidenceLevel = "LOW" | "MEDIUM" | "HIGH";

type CategoryHistory = {
  categoryId: string | null;
  monthlyTotals: Map<string, number>;
  observedMonths: number;
  medianCents: number;
  confidence: number;
  confidenceLevel: ConfidenceLevel;
  label: string;
};

const NO_CATEGORY_ID = "__no_category__";
const NO_CATEGORY_LABEL = "Sem categoria";

const CONFIDENCE_BY_OBSERVED: Record<number, { level: ConfidenceLevel; value: number }> = {
  1: { level: "LOW", value: 0.25 },
  2: { level: "MEDIUM", value: 0.5 },
  3: { level: "HIGH", value: 1 },
};

function safeAdd(left: number, right: number): number {
  const total = left + right;
  if (!Number.isSafeInteger(total)) {
    throw new Error("Acumulador de centavos excedeu a faixa inteira segura.");
  }
  return total;
}

function monthOffset(month: string, offset: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function isEligibleExpense(tx: ExpenseHistoryTransaction, cutoffDay: string): boolean {
  if (tx.deletedAt) return false;
  if (tx.currency && tx.currency !== "BRL") return false;
  if (!tx.status || tx.status !== "CONFIRMED") return false;
  if (tx.isTransfer || tx.type === "TRANSFER") return false;
  if (tx.isInvestment) return false;
  if (tx.isGoalContribution) return false;
  if (tx.isRefund) return false;
  if (tx.direction !== "OUT" || tx.type !== "EXPENSE") return false;
  if (financeDay(tx.date) > cutoffDay) return false;
  return true;
}

function toCentsChecked(value: MoneyInput): number {
  const decimal = toMoneyDecimal(value);
  if (!decimal.isFinite()) throw new Error("Valor monetário não finito no histórico financeiro.");
  if (decimal.isNegative()) throw new Error("Despesa histórica não pode ter valor negativo.");
  if (decimal.isZero()) return 0;
  const cents = toCents(value);
  if (!Number.isSafeInteger(cents) || cents <= 0) return 0;
  return cents;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return Math.floor(safeAdd(sorted[middle - 1], sorted[middle]) / 2 + 0.5);
}

function categoryIdKey(categoryId: string | null): string {
  return categoryId ?? NO_CATEGORY_ID;
}

function resolveHistoryMonths(currentMonth: string, historyMonthsAvailable?: string[]): string[] {
  const defaultHistoryMonths = [
    monthOffset(currentMonth, -3),
    monthOffset(currentMonth, -2),
    monthOffset(currentMonth, -1),
  ];
  const historyMonths = (historyMonthsAvailable ?? defaultHistoryMonths)
    .filter((month) => /^\d{4}-\d{2}$/.test(month) && month < currentMonth)
    .sort()
    .slice(-3);
  for (const month of historyMonths) {
    const [, monthNumber] = month.split("-").map(Number);
    if (monthNumber < 1 || monthNumber > 12) {
      throw new Error(`Mês histórico inválido: ${month}`);
    }
  }
  return historyMonths;
}

function computeCategoryHistories(
  historyMonths: string[],
  transactions: ExpenseHistoryTransaction[],
  cutoffDay: string,
  excludedIds: Set<string>,
): Map<string, CategoryHistory> {
  const totals = new Map<string, Map<string, number>>();
  const observedByCategory = new Map<string, Set<string>>();
  const categoryNames = new Map<string, string>();

  for (const tx of transactions) {
    if (!isEligibleExpense(tx, cutoffDay)) continue;
    if (excludedIds.has(tx.id)) continue;

    const month = competenceMonthFromDate(tx.date);
    if (!historyMonths.includes(month)) continue;

    const catKey = categoryIdKey(tx.categoryId);
    const categoryName = tx.categoryName?.trim();
    if (categoryName && !categoryNames.has(catKey)) categoryNames.set(catKey, categoryName);
    if (!totals.has(catKey)) {
      totals.set(catKey, new Map(historyMonths.map((m) => [m, 0])));
      observedByCategory.set(catKey, new Set());
    }
    const monthTotal = totals.get(catKey)!;
    monthTotal.set(month, safeAdd(monthTotal.get(month) ?? 0, toCentsChecked(tx.amount)));
    observedByCategory.get(catKey)!.add(month);
  }

  const histories = new Map<string, CategoryHistory>();
  for (const [catKey, monthTotal] of totals) {
    const values = historyMonths.map((month) => monthTotal.get(month) ?? 0);
    const observedSet = observedByCategory.get(catKey)!;
    const observedMonths = observedSet.size;
    const medianCents = median(values);
    const confidenceInfo = CONFIDENCE_BY_OBSERVED[observedMonths] ?? { level: "LOW", value: 0.25 };
    histories.set(catKey, {
      categoryId: catKey === NO_CATEGORY_ID ? null : catKey,
      monthlyTotals: monthTotal,
      observedMonths,
      medianCents,
      confidence: confidenceInfo.value,
      confidenceLevel: confidenceInfo.level,
      label: catKey === NO_CATEGORY_ID ? NO_CATEGORY_LABEL : categoryNames.get(catKey) ?? "Categoria",
    });
  }
  return histories;
}

export function buildHistoricalExpenseForecast(
  input: HistoricalExpenseForecastInput,
): HistoricalExpenseForecastResult {
  const asOfDate = financeDay(input.asOfDate);
  const cutoffDay = financeDay(input.cutoffDate ?? input.asOfDate);
  const plan = buildForecastPlan({ asOfDate, cutoffDate: cutoffDay, openingBalanceCents: 0 });
  const currentMonth = plan.currentMonth;
  const historyMonths = resolveHistoryMonths(currentMonth, input.historyMonthsAvailable);

  const excludedIds = new Set(input.excludedTransactionIds ?? []);
  const histories = computeCategoryHistories(historyMonths, input.transactions, cutoffDay, excludedIds);

  const realizedByCategoryMonth = new Map<string, number>();
  for (const total of input.realizedTotalsByCategory ?? []) {
    if (total.month !== currentMonth) continue;
    if (!Number.isSafeInteger(total.cents) || total.cents < 0) {
      throw new Error("Total realizado por categoria deve ser centavos inteiros não negativos.");
    }
    const catKey = categoryIdKey(total.categoryId);
    realizedByCategoryMonth.set(catKey, safeAdd(realizedByCategoryMonth.get(catKey) ?? 0, total.cents));
  }

  const items = buildHistoricalItems(
    plan.months,
    currentMonth,
    histories,
    realizedByCategoryMonth,
    selectMedianValues,
  );

  const diagnoses = buildConfirmedDiagnoses(items, input.confirmedSources);

  return { plannedItems: items, diagnoses };
}
