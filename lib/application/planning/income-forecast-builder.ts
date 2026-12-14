import { competenceMonthFromDate } from "@/lib/finance/dates";
import type { MoneyInput } from "@/lib/finance/canonical-money";
import { buildForecastPlan, financeDay, toCents, type ForecastPlannedItem } from "./monthly-forecast-service";

type Cadence = "WEEKLY" | "MONTHLY";
type Direction = "IN" | "OUT" | "NEUTRAL";
type TransactionStatus = "PENDING" | "CONFIRMED" | "IGNORED" | "DELETED" | "NEEDS_REVIEW";

export type IncomeProfileInput = {
  id: string;
  startsAt: Date | string;
  endsAt: Date | string | null;
  manualAmount: MoneyInput | null;
  sourceCategoryId: string | null;
};

export type IncomeCommitmentInput = {
  id: string;
  name: string;
  direction: Direction;
  amount: MoneyInput;
  cadence: Cadence;
  nextDate: Date | string;
  endDate: Date | string | null;
  categoryId: string | null;
  status: "CONFIRMED" | "CANDIDATE" | "PAUSED" | "REJECTED";
};

export type IncomeHistoryTransaction = {
  id: string;
  date: Date | string;
  amount: MoneyInput;
  categoryId: string | null;
  direction: Direction;
  type: string;
  status?: TransactionStatus | null;
  currency?: string;
  isTransfer?: boolean;
  isInvestment?: boolean;
  isGoalContribution?: boolean;
  isRefund?: boolean;
  deletedAt?: Date | string | null;
};

export type IncomeForecastInput = {
  asOfDate: Date | string;
  cutoffDate?: Date | string;
  profiles: IncomeProfileInput[];
  commitments: IncomeCommitmentInput[];
  transactions: IncomeHistoryTransaction[];
  /** Complete months for which the caller has ledger coverage; defaults to the three months before the current month. */
  historyMonthsAvailable?: string[];
};

function safeAdd(left: number, right: number): number {
  const total = left + right;
  if (!Number.isSafeInteger(total)) throw new Error("Soma de receitas excedeu a faixa segura de centavos.");
  return total;
}

function monthBounds(month: string): { first: string; last: string } {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return { first: `${month}-01`, last: `${month}-${String(lastDay).padStart(2, "0")}` };
}

function monthOffset(month: string, offset: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function overlapsMonth(profile: IncomeProfileInput, month: string): boolean {
  const { first, last } = monthBounds(month);
  const startsAt = financeDay(profile.startsAt);
  const endsAt = profile.endsAt ? financeDay(profile.endsAt) : null;
  return startsAt <= last && (endsAt === null || endsAt >= first);
}

function eligibleRealizedIncome(transaction: IncomeHistoryTransaction, cutoffDay: string): boolean {
  return (
    transaction.direction === "IN" &&
    transaction.type === "INCOME" &&
    (!transaction.status || transaction.status === "CONFIRMED") &&
    !transaction.deletedAt &&
    (!transaction.currency || transaction.currency === "BRL") &&
    !transaction.isTransfer &&
    !transaction.isInvestment &&
    !transaction.isGoalContribution &&
    !transaction.isRefund &&
    financeDay(transaction.date) <= cutoffDay
  );
}

function item(input: {
  id: string;
  label: string;
  month: string;
  amountCents: number;
  source: "PLANNED_INCOME" | "COMMITMENT" | "HISTORICAL_ESTIMATE";
  estimated: boolean;
  confidence: number;
}): ForecastPlannedItem {
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents < 0) {
    throw new Error("Receita projetada deve ser centavos inteiros não negativos.");
  }
  return {
    id: input.id,
    label: input.label,
    month: input.month,
    amountCents: input.amountCents,
    direction: "IN",
    source: input.source,
    estimated: input.estimated,
    confidence: input.confidence,
    bucket: "income",
  };
}

function latestProfileForMonth(profiles: IncomeProfileInput[], month: string): IncomeProfileInput | undefined {
  return profiles
    .filter((profile) => overlapsMonth(profile, month))
    .sort((a, b) => financeDay(b.startsAt).localeCompare(financeDay(a.startsAt)) || b.id.localeCompare(a.id))[0];
}

function addDays(day: string, count: number): string {
  const date = new Date(`${day}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

function addMonthsFromAnchor(anchor: string, offset: number): string {
  const [year, month, day] = anchor.split("-").map(Number);
  const targetMonth = new Date(Date.UTC(year, month - 1 + offset, 1));
  const lastDay = new Date(Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth() + 1, 0)).getUTCDate();
  targetMonth.setUTCDate(Math.min(day, lastDay));
  return targetMonth.toISOString().slice(0, 10);
}

function commitmentOccurrences(
  commitment: IncomeCommitmentInput,
  months: string[],
  cutoffDay: string,
): Array<{ date: string; month: string }> {
  if (commitment.status !== "CONFIRMED" || commitment.direction !== "IN" || months.length === 0) return [];
  const anchor = financeDay(commitment.nextDate);
  const endDay = commitment.endDate ? financeDay(commitment.endDate) : null;
  const firstMonth = months[0];
  const lastMonth = months[months.length - 1];
  const result: Array<{ date: string; month: string }> = [];
  const maxIterations = 400;

  for (let i = 0; i < maxIterations; i += 1) {
    const date = commitment.cadence === "WEEKLY" ? addDays(anchor, i * 7) : addMonthsFromAnchor(anchor, i);
    const month = competenceMonthFromDate(date);
    if (month > lastMonth || (endDay !== null && date > endDay)) break;
    if (month >= firstMonth && date > cutoffDay) result.push({ date, month });
  }
  return result;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return Math.floor(safeAdd(sorted[middle - 1], sorted[middle]) / 2 + 0.5);
}

function historyForCategory(
  categoryId: string,
  months: string[],
  transactions: IncomeHistoryTransaction[],
  cutoffDay: string,
): { medianCents: number | null; observedMonths: number } {
  const totals = new Map(months.map((month) => [month, 0]));
  for (const transaction of transactions) {
    if (!eligibleRealizedIncome(transaction, cutoffDay) || transaction.categoryId !== categoryId) continue;
    const month = competenceMonthFromDate(transaction.date);
    if (!totals.has(month)) continue;
    totals.set(month, safeAdd(totals.get(month) ?? 0, toCents(transaction.amount)));
  }
  const values = months.map((month) => totals.get(month) ?? 0);
  const observedMonths = months.length;
  return {
    medianCents: observedMonths === 0 ? null : median(values),
    observedMonths,
  };
}

export function buildIncomeForecast(input: IncomeForecastInput): ForecastPlannedItem[] {
  const asOfDate = input.asOfDate instanceof Date ? input.asOfDate.toISOString() : input.asOfDate;
  const cutoffDate = input.cutoffDate ?? input.asOfDate;
  const plan = buildForecastPlan({
    asOfDate,
    cutoffDate: cutoffDate instanceof Date ? cutoffDate.toISOString() : cutoffDate,
    openingBalanceCents: 0,
  });
  const cutoffDay = financeDay(input.cutoffDate ?? input.asOfDate);
  const currentMonth = plan.currentMonth;
  const defaultHistoryMonths = [monthOffset(currentMonth, -3), monthOffset(currentMonth, -2), monthOffset(currentMonth, -1)];
  const historyMonths = (input.historyMonthsAvailable ?? defaultHistoryMonths)
    .filter((month) => /^\d{4}-\d{2}$/.test(month) && month < currentMonth)
    .sort()
    .slice(-3);
  for (const month of historyMonths) {
    const [, monthNumber] = month.split("-").map(Number);
    if (monthNumber < 1 || monthNumber > 12) throw new Error(`Mês histórico inválido: ${month}`);
  }
  const eligibleTransactions = input.transactions.filter((transaction) => eligibleRealizedIncome(transaction, cutoffDay));
  const realizedByMonth = new Map<string, number>();
  const realizedByCategoryMonth = new Map<string, number>();
  for (const transaction of eligibleTransactions) {
    const month = competenceMonthFromDate(transaction.date);
    if (month !== currentMonth) continue;
    const amountCents = toCents(transaction.amount);
    realizedByMonth.set(month, safeAdd(realizedByMonth.get(month) ?? 0, amountCents));
    if (transaction.categoryId) {
      const key = `${transaction.categoryId}:${month}`;
      realizedByCategoryMonth.set(key, safeAdd(realizedByCategoryMonth.get(key) ?? 0, amountCents));
    }
  }

  const items: ForecastPlannedItem[] = [];
  const manualAmountByMonth = new Map<string, number>();
  for (const month of plan.months) {
    const profile = latestProfileForMonth(input.profiles, month);
    if (!profile) continue;
    if (profile.manualAmount !== null) {
      const monthlyCents = toCents(profile.manualAmount);
      manualAmountByMonth.set(month, monthlyCents);
      const realizedCents = month === currentMonth ? realizedByMonth.get(month) ?? 0 : 0;
      const remaining = Math.max(0, monthlyCents - realizedCents);
      if (remaining > 0) {
        items.push(item({
          id: `income-profile:${profile.id}:${month}`,
          label: "Renda manual",
          month,
          amountCents: remaining,
          source: "PLANNED_INCOME",
          estimated: false,
          confidence: 1,
        }));
      }
    } else if (profile.sourceCategoryId) {
      const { medianCents, observedMonths } = historyForCategory(profile.sourceCategoryId, historyMonths, eligibleTransactions, cutoffDay);
      if (medianCents === null || medianCents === 0) continue;
      const explicitEquivalent = input.commitments.some((commitment) => {
        if (commitment.status !== "CONFIRMED" || commitment.direction !== "IN" || commitment.categoryId !== profile.sourceCategoryId) return false;
        const amountCents = toCents(commitment.amount);
        return amountCents === medianCents && commitmentOccurrences(commitment, plan.months, cutoffDay).some((occurrence) => occurrence.month === month);
      });
      if (explicitEquivalent) continue;
      const realizedCents = month === currentMonth ? realizedByCategoryMonth.get(`${profile.sourceCategoryId}:${month}`) ?? 0 : 0;
      const remaining = Math.max(0, medianCents - realizedCents);
      if (remaining > 0) {
        items.push(item({
          id: `historical-income:${profile.id}:${profile.sourceCategoryId}:${month}`,
          label: "Estimativa de receita por categoria",
          month,
          amountCents: remaining,
          source: "HISTORICAL_ESTIMATE",
          estimated: true,
          confidence: observedMonths >= 3 ? 1 : observedMonths === 2 ? 0.5 : 0.25,
        }));
      }
    }
  }

  for (const commitment of input.commitments) {
    const amountCents = toCents(commitment.amount);
    if (amountCents <= 0 || commitment.status !== "CONFIRMED" || commitment.direction !== "IN") continue;
    for (const occurrence of commitmentOccurrences(commitment, plan.months, cutoffDay)) {
      if (manualAmountByMonth.get(occurrence.month) === amountCents) continue;
      items.push(item({
        id: `income-commitment:${commitment.id}:${occurrence.date}`,
        label: commitment.name,
        month: occurrence.month,
        amountCents,
        source: "COMMITMENT",
        estimated: false,
        confidence: 1,
      }));
    }
  }

  return items.sort((a, b) => a.month.localeCompare(b.month) || a.id.localeCompare(b.id));
}
