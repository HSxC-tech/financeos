import { Prisma } from "@prisma/client";
import { competenceMonthFromDate, financeTimeZone } from "@/lib/finance/dates";
import { MoneyInput, toMoneyDecimal } from "@/lib/finance/canonical-money";

export type ForecastDirection = "IN" | "OUT";

export type ForecastSource =
  | "REALIZED"
  | "PLANNED_INCOME"
  | "COMMITMENT"
  | "RECURRENCE"
  | "CARD_INSTALLMENT"
  | "DEBT_INSTALLMENT"
  | "HISTORICAL_ESTIMATE"
  | "SIMULATION";

export type PlannedBucket = "income" | "expense" | "cash";

export const CONFIDENCE_HIGH_THRESHOLD = 0.8;
export const CONFIDENCE_MEDIUM_THRESHOLD = 0.5;

export type ForecastBreakdownItem = {
  id: string;
  label: string;
  amountCents: number;
  direction: ForecastDirection;
  source: ForecastSource;
  confidence: number;
  estimated: boolean;
  cashImpactCents: number;
};

export type ForecastBucket = {
  realizedCents: number;
  confirmedCents: number;
  estimatedCents: number;
  totalCents: number;
};

export type MonthlyForecast = {
  month: string;
  income: ForecastBucket;
  expenses: ForecastBucket;
  resultCents: number;
  cashSurplusCents: number;
  openingBalanceCents: number;
  closingBalanceCents: number;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  sources: ForecastBreakdownItem[];
};

export type ForecastRealizedTransaction = {
  id: string;
  date: string;
  amount: MoneyInput;
  direction: "IN" | "OUT" | "NEUTRAL";
  type: string;
  status?: string | null;
  isTransfer?: boolean;
  isInvestment?: boolean;
  isGoalContribution?: boolean;
  isRefund?: boolean;
  deletedAt?: string | null;
  currency?: string;
  description?: string | null;
  cashImpactCents?: number;
};

export type ForecastPlannedItem = {
  id: string;
  month: string;
  label: string;
  direction: ForecastDirection;
  amountCents: number;
  source: Exclude<ForecastSource, "REALIZED">;
  estimated: boolean;
  confidence: number;
  bucket: PlannedBucket;
};

export type ForecastInput = {
  asOfDate: string;
  cutoffDate?: string;
  openingBalanceCents: number;
  realizedTransactions?: ForecastRealizedTransaction[];
  plannedItems?: ForecastPlannedItem[];
};

export type ForecastPlan = {
  months: string[];
  currentMonth: string;
  cutoffDate: string;
};

export function toCents(value: MoneyInput): number {
  const decimal = toMoneyDecimal(value).abs().mul(100);
  const rounded = decimal.toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
  const cents = parseInt(rounded.toFixed(0), 10);
  if (!Number.isSafeInteger(cents)) {
    throw new Error("Valor monetario fora da faixa inteira segura de centavos.");
  }
  return cents;
}

function safeAdd(left: number, right: number): number {
  const result = left + right;
  if (!Number.isSafeInteger(result)) {
    throw new Error("Acumulador de centavos excedeu a faixa inteira segura.");
  }
  return result;
}

export function nextYearMonths(startMonth: string, count: number): string[] {
  if (!/^\d{4}-\d{2}$/.test(startMonth)) {
    throw new Error("Formato de mes invalido: use YYYY-MM.");
  }
  if (!Number.isInteger(count) || count < 1 || count > 1200) {
    throw new Error("Contagem de meses deve ser um inteiro entre 1 e 1200.");
  }
  const [yearStr, monthStr] = startMonth.split("-");
  let year = parseInt(yearStr, 10);
  let month = parseInt(monthStr, 10);
  if (month < 1 || month > 12) {
    throw new Error("Mes invalido: use 01 a 12.");
  }
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return result;
}

export function buildForecastPlan(input: ForecastInput): ForecastPlan {
  const currentMonth = competenceMonthFromDate(input.asOfDate);
  return { months: nextYearMonths(currentMonth, 6), currentMonth, cutoffDate: input.cutoffDate ?? input.asOfDate };
}

function parseDateOnly(value: string): Date {
  const trimmed = value.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const [, year, month, day] = dateOnly;
    return new Date(`${year}-${month}-${day}T12:00:00.000Z`);
  }
  return new Date(trimmed);
}

export function financeDay(value: Date | string): string {
  const date = typeof value === "string" ? parseDateOnly(value) : value;
  if (Number.isNaN(date.getTime())) {
    throw new Error("Data invalida para dia financeiro.");
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: financeTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error("Could not derive finance day");
  }
  return `${year}-${month}-${day}`;
}

type ClassifiedRealized = {
  item: ForecastBreakdownItem;
  bucket: PlannedBucket;
};

function classifyRealized(tx: ForecastRealizedTransaction): ClassifiedRealized | null {
  if (tx.status && tx.status !== "CONFIRMED") return null;
  if (tx.deletedAt) return null;
  if (tx.currency && tx.currency !== "BRL") return null;
  if (tx.isTransfer || tx.type === "TRANSFER") return null;

  const amountCents = toCents(tx.amount);
  if (amountCents === 0) return null;

  const isIncome = tx.direction === "IN" && tx.type === "INCOME";
  const isExpense =
    tx.direction === "OUT" &&
    tx.type === "EXPENSE" &&
    !tx.isInvestment &&
    !tx.isGoalContribution;

  let bucket: PlannedBucket;
  let direction: ForecastDirection;
  if (isIncome) {
    bucket = "income";
    direction = "IN";
  } else if (isExpense) {
    bucket = "expense";
    direction = "OUT";
  } else if (tx.direction === "IN") {
    bucket = "cash";
    direction = "IN";
  } else if (tx.direction === "OUT") {
    bucket = "cash";
    direction = "OUT";
  } else {
    return null;
  }

  const defaultCashImpact = direction === "IN" ? amountCents : -amountCents;
  const cashImpact =
    tx.cashImpactCents !== undefined ? resolveCashImpact(tx.cashImpactCents) : defaultCashImpact;

  return buildClassified(tx, amountCents, direction, bucket, cashImpact);
}

function resolveCashImpact(value: number): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error("cashImpactCents de lancamento fora da faixa inteira segura.");
  }
  return value;
}

function buildClassified(
  tx: ForecastRealizedTransaction,
  amountCents: number,
  direction: ForecastDirection,
  bucket: PlannedBucket,
  cashImpact: number
): ClassifiedRealized {
  return {
    item: {
      id: tx.id,
      label: tx.description || tx.type,
      amountCents,
      direction,
      source: "REALIZED",
      confidence: 1,
      estimated: false,
      cashImpactCents: cashImpact,
    },
    bucket,
  };
}

type PlannedEntry = {
  item: ForecastBreakdownItem;
  bucket: PlannedBucket;
};

function toPlannedEntry(planned: ForecastPlannedItem): PlannedEntry {
  if (!Number.isSafeInteger(planned.amountCents)) {
    throw new Error("Valor monetario de item planejado fora da faixa inteira segura de centavos.");
  }
  if (planned.amountCents < 0) {
    throw new Error("amountCents de item planejado nao pode ser negativo.");
  }
  if (!Number.isFinite(planned.confidence) || planned.confidence < 0 || planned.confidence > 1) {
    throw new Error("confidence de item planejado deve estar entre 0 e 1.");
  }

  if (
    (planned.direction === "IN" && (planned.bucket !== "income" && planned.bucket !== "cash")) ||
    (planned.direction === "OUT" && (planned.bucket !== "expense" && planned.bucket !== "cash"))
  ) {
    throw new Error(
      "Combinacao incoerente entre direction e bucket: entrada IN exige bucket income ou cash; saida OUT exige expense ou cash."
    );
  }

  const effectiveConfidence = planned.estimated ? planned.confidence : 1;

  const cashImpact = planned.direction === "IN" ? planned.amountCents : -planned.amountCents;
  return {
    item: {
      id: planned.id,
      label: planned.label,
      amountCents: planned.amountCents,
      direction: planned.direction,
      source: planned.source,
      confidence: effectiveConfidence,
      estimated: planned.estimated,
      cashImpactCents: cashImpact,
    },
    bucket: planned.bucket,
  };
}

function emptyBucket(): ForecastBucket {
  return { realizedCents: 0, confirmedCents: 0, estimatedCents: 0, totalCents: 0 };
}

export function monthConfidence(sources: ForecastBreakdownItem[]): "HIGH" | "MEDIUM" | "LOW" {
  const positiveSources = sources.filter((s) => s.amountCents > 0 && s.source !== "SIMULATION");
  if (positiveSources.length === 0) return "LOW";

  const totalCents = positiveSources.reduce((sum, s) => safeAdd(sum, s.amountCents), 0);
  const weightedSum = positiveSources.reduce((sum, s) => {
    if (!Number.isFinite(s.confidence) || s.confidence < 0 || s.confidence > 1) {
      throw new Error("confidence da fonte deve estar entre 0 e 1.");
    }
    return sum.plus(new Prisma.Decimal(s.amountCents).mul(String(s.confidence)));
  }, new Prisma.Decimal(0));

  const weightedConfidence = totalCents > 0 ? weightedSum.div(totalCents) : new Prisma.Decimal(0);

  if (weightedConfidence.greaterThanOrEqualTo(String(CONFIDENCE_HIGH_THRESHOLD))) return "HIGH";
  if (weightedConfidence.greaterThanOrEqualTo(String(CONFIDENCE_MEDIUM_THRESHOLD))) return "MEDIUM";
  return "LOW";
}

export function buildMonthlyForecast(input: ForecastInput): MonthlyForecast[] {
  if (!Number.isSafeInteger(input.openingBalanceCents)) {
    throw new Error("openingBalanceCents fora da faixa inteira segura de centavos.");
  }

  const plan = buildForecastPlan(input);
  const horizon = new Set(plan.months);
  const cutoff = plan.cutoffDate;

  const classifiedByMonth = new Map<string, ClassifiedRealized[]>();
  const plannedByMonth = new Map<string, PlannedEntry[]>();

  for (const tx of input.realizedTransactions ?? []) {
    const txMonth = competenceMonthFromDate(tx.date);
    if (!horizon.has(txMonth)) continue;
    if (financeDay(tx.date) > financeDay(cutoff)) continue;
    const classified = classifyRealized(tx);
    if (!classified) continue;
    const list = classifiedByMonth.get(txMonth) ?? [];
    list.push(classified);
    classifiedByMonth.set(txMonth, list);
  }

  for (const planned of input.plannedItems ?? []) {
    if (!horizon.has(planned.month)) continue;
    const entry = toPlannedEntry(planned);
    const list = plannedByMonth.get(planned.month) ?? [];
    list.push(entry);
    plannedByMonth.set(planned.month, list);
  }

  const result: MonthlyForecast[] = [];
  let openingBalance = input.openingBalanceCents;

  for (const month of plan.months) {
    const realized = classifiedByMonth.get(month) ?? [];
    const planned = plannedByMonth.get(month) ?? [];

    const merged: Array<{ item: ForecastBreakdownItem; bucket: PlannedBucket }> = [];
    const seenIds = new Set<string>();
    for (const entry of [...realized, ...planned]) {
      if (seenIds.has(entry.item.id)) continue;
      seenIds.add(entry.item.id);
      merged.push(entry);
    }
    merged.sort((a, b) => {
      if (a.item.source !== b.item.source) return a.item.source.localeCompare(b.item.source);
      return a.item.id.localeCompare(b.item.id);
    });

    const sources = merged.map((entry) => entry.item);
    const incomeBucket = emptyBucket();
    const expenseBucket = emptyBucket();
    let cashSurplus = 0;

    for (const entry of merged) {
      const { item, bucket } = entry;
      cashSurplus = safeAdd(cashSurplus, item.cashImpactCents);
      if (bucket === "income") {
        if (item.source === "REALIZED") incomeBucket.realizedCents = safeAdd(incomeBucket.realizedCents, item.amountCents);
        else if (item.estimated) incomeBucket.estimatedCents = safeAdd(incomeBucket.estimatedCents, item.amountCents);
        else incomeBucket.confirmedCents = safeAdd(incomeBucket.confirmedCents, item.amountCents);
      } else if (bucket === "expense") {
        if (item.source === "REALIZED") expenseBucket.realizedCents = safeAdd(expenseBucket.realizedCents, item.amountCents);
        else if (item.estimated) expenseBucket.estimatedCents = safeAdd(expenseBucket.estimatedCents, item.amountCents);
        else expenseBucket.confirmedCents = safeAdd(expenseBucket.confirmedCents, item.amountCents);
      }
    }

    incomeBucket.totalCents = safeAdd(
      safeAdd(incomeBucket.realizedCents, incomeBucket.confirmedCents),
      incomeBucket.estimatedCents
    );
    expenseBucket.totalCents = safeAdd(
      safeAdd(expenseBucket.realizedCents, expenseBucket.confirmedCents),
      expenseBucket.estimatedCents
    );
    const resultCents = safeAdd(incomeBucket.totalCents, -expenseBucket.totalCents);
    const closingBalance = safeAdd(openingBalance, cashSurplus);

    result.push({
      month,
      income: incomeBucket,
      expenses: expenseBucket,
      resultCents,
      cashSurplusCents: cashSurplus,
      openingBalanceCents: openingBalance,
      closingBalanceCents: closingBalance,
      confidence: monthConfidence(sources),
      sources,
    });

    openingBalance = closingBalance;
  }

  return result;
}
