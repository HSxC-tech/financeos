import type { ForecastPlannedItem } from "./monthly-forecast-service";
import { buildForecastPlan, financeDay, toCents } from "./monthly-forecast-service";
import { toMoneyDecimal, type MoneyInput } from "@/lib/finance/canonical-money";

export type ExpenseCadence = "WEEKLY" | "MONTHLY";
export type ExpenseCommitmentStatus = "CONFIRMED" | "CANDIDATE" | "REJECTED" | "PAUSED";

export type ExpenseCommitmentInput = {
  id: string;
  name: string;
  amount: MoneyInput;
  cadence: ExpenseCadence;
  nextDate: Date | string;
  endDate: Date | string | null;
  categoryId: string | null;
  status: ExpenseCommitmentStatus;
  direction: "IN" | "OUT";
};

export type RecurrenceInput = {
  id: string;
  merchantName: string | null;
  medianAmount: MoneyInput;
  cadence: ExpenseCadence;
  confidence: number;
  nextExpectedDate: Date | string | null;
  status: ExpenseCommitmentStatus;
};

export type CreditCardInstallmentInput = {
  installmentId: string;
  purchaseId: string;
  number: number;
  amount: MoneyInput;
  invoiceMonth: string;
  invoiceDueDate: Date | string | null;
  merchantName?: string | null;
};

export type DebtInstallmentInput = {
  installmentId: string;
  debtAccountId: string;
  debtAccountName?: string | null;
  number: number;
  dueDate: Date | string;
  principal: MoneyInput;
  interest: MoneyInput;
  penalty: MoneyInput;
  fee: MoneyInput;
  paid: boolean;
};

export type ExpenseForecastInput = {
  asOfDate: Date | string;
  cutoffDate?: Date | string;
  commitments: ExpenseCommitmentInput[];
  recurrences: RecurrenceInput[];
  creditCardInstallments: CreditCardInstallmentInput[];
  debtInstallments: DebtInstallmentInput[];
};

export type ConflictDiagnosis = {
  type: "POSSIBLE_OVERLAP";
  targetId: string;
  duplicateOfId: string;
  month: string;
  reason: string;
};

export type ExpenseForecastResult = {
  plannedItems: ForecastPlannedItem[];
  diagnoses: ConflictDiagnosis[];
};

type PendingItem = {
  id: string;
  month: string;
  occurrenceDate: string;
  source: ForecastPlannedItem["source"];
  amountCents: number;
  bucket: "expense" | "cash";
  label: string;
  confidence: number;
  estimated: boolean;
  groupId: string;
  deduplicationKey: string | null;
  overlapAmountCents: number;
};

function normalizeLabel(label: string | null | undefined): string | null {
  const normalized = label?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return normalized || null;
}

function exactIdentity(label: string | null | undefined, date: string | null, cents: number): string | null {
  const normalizedLabel = normalizeLabel(label);
  return normalizedLabel && date ? `${date}:${cents}:${normalizedLabel}` : null;
}

function normalizeDateOnly(value: Date | string): string {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) throw new Error("Data inválida na projeção de despesas.");
    return financeDay(value);
  }
  const trimmed = value.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
      throw new Error(`Data inválida na projeção de despesas: ${value}`);
    }
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (!Number.isFinite(parsed.getTime())) throw new Error(`Data inválida na projeção de despesas: ${value}`);
  return financeDay(parsed);
}

function toPositiveCents(value: MoneyInput): number | null {
  const decimal = toMoneyDecimal(value);
  if (!decimal.isFinite()) throw new Error("Valor monetário não finito na projeção de despesas.");
  if (decimal.isNegative()) throw new Error("Valor monetário de obrigação não pode ser negativo.");
  if (decimal.isZero()) return null;
  const cents = toCents(decimal);
  if (!Number.isSafeInteger(cents)) throw new Error("Valor monetário excede a faixa segura de centavos.");
  return cents > 0 ? cents : null;
}

function safeAdd(left: number, right: number): number {
  const result = left + right;
  if (!Number.isSafeInteger(result)) throw new Error("Soma de centavos excedeu a faixa inteira segura.");
  return result;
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

function recurringOccurrences(
  cadence: ExpenseCadence,
  anchor: string,
  months: string[],
  cutoffDay: string,
  endDay: string | null = null
): Array<{ date: string; month: string }> {
  const firstMonth = months[0];
  const lastMonth = months[months.length - 1];
  const result: Array<{ date: string; month: string }> = [];
  for (let i = 0; i < 400; i += 1) {
    const date = cadence === "WEEKLY" ? addDays(anchor, i * 7) : addMonthsFromAnchor(anchor, i);
    const month = date.slice(0, 7);
    if (month > lastMonth || (endDay && date > endDay)) break;
    if (month >= firstMonth && date > cutoffDay) result.push({ date, month });
  }
  return result;
}

function addPending(
  pending: PendingItem[],
  item: Omit<PendingItem, "month"> & { month: string }
): void {
  pending.push(item);
}

function toPlannedItem(item: PendingItem): ForecastPlannedItem {
  if (!Number.isSafeInteger(item.amountCents) || item.amountCents <= 0) {
    throw new Error("Valor monetário planejado deve ser centavos inteiros positivos.");
  }
  if (!Number.isFinite(item.confidence) || item.confidence < 0 || item.confidence > 1) {
    throw new Error("Confiança deve estar entre 0 e 1.");
  }
  return {
    id: item.id,
    month: item.month,
    label: item.label,
    direction: "OUT",
    amountCents: item.amountCents,
    source: item.source,
    estimated: item.estimated,
    confidence: item.confidence,
    bucket: item.bucket,
  };
}

function addPossibleOverlapDiagnoses(items: PendingItem[]): ConflictDiagnosis[] {
  const byMonthAmount = new Map<string, PendingItem[]>();
  for (const item of items) {
    const key = `${item.month}:${item.overlapAmountCents}`;
    const list = byMonthAmount.get(key) ?? [];
    if (!list.some((existing) => existing.groupId === item.groupId)) list.push(item);
    byMonthAmount.set(key, list);
  }
  const diagnoses: ConflictDiagnosis[] = [];
  for (const list of byMonthAmount.values()) {
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        if (list[i].source === list[j].source) continue;
        diagnoses.push({
          type: "POSSIBLE_OVERLAP",
          targetId: list[j].id,
          duplicateOfId: list[i].id,
          month: list[i].month,
          reason: "Duas fontes têm o mesmo valor no mês, mas nome/data não confirmam a mesma obrigação; ambas foram mantidas para revisão.",
        });
      }
    }
  }
  return diagnoses;
}

export function buildExpenseForecast(input: ExpenseForecastInput): ExpenseForecastResult {
  const asOfDate = normalizeDateOnly(input.asOfDate);
  const cutoffDay = normalizeDateOnly(input.cutoffDate ?? input.asOfDate);
  const plan = buildForecastPlan({ asOfDate, cutoffDate: cutoffDay, openingBalanceCents: 0 });
  const horizon = new Set(plan.months);
  const pending: PendingItem[] = [];

  for (const commitment of input.commitments) {
    if (commitment.status !== "CONFIRMED" || commitment.direction !== "OUT") continue;
    const amountCents = toPositiveCents(commitment.amount);
    if (amountCents === null) continue;
    const anchor = normalizeDateOnly(commitment.nextDate);
    const endDay = commitment.endDate ? normalizeDateOnly(commitment.endDate) : null;
    for (const occurrence of recurringOccurrences(commitment.cadence, anchor, plan.months, cutoffDay, endDay)) {
      if (!horizon.has(occurrence.month)) continue;
      addPending(pending, {
        id: `expense-commitment:${commitment.id}:${occurrence.date}`,
        groupId: `expense-commitment:${commitment.id}:${occurrence.date}`,
        deduplicationKey: exactIdentity(commitment.name, occurrence.date, amountCents),
        overlapAmountCents: amountCents,
        month: occurrence.month,
        occurrenceDate: occurrence.date,
        source: "COMMITMENT",
        amountCents,
        bucket: "expense",
        label: commitment.name,
        confidence: 1,
        estimated: false,
      });
    }
  }

  for (const recurrence of input.recurrences) {
    if (recurrence.status !== "CONFIRMED" || !recurrence.nextExpectedDate) continue;
    const amountCents = toPositiveCents(recurrence.medianAmount);
    if (amountCents === null) continue;
    if (!Number.isFinite(recurrence.confidence) || recurrence.confidence < 0 || recurrence.confidence > 1) continue;
    const anchor = normalizeDateOnly(recurrence.nextExpectedDate);
    for (const occurrence of recurringOccurrences(recurrence.cadence, anchor, plan.months, cutoffDay)) {
      if (!horizon.has(occurrence.month)) continue;
      addPending(pending, {
        id: `expense-recurrence:${recurrence.id}:${occurrence.date}`,
        groupId: `expense-recurrence:${recurrence.id}:${occurrence.date}`,
        deduplicationKey: exactIdentity(recurrence.merchantName, occurrence.date, amountCents),
        overlapAmountCents: amountCents,
        month: occurrence.month,
        occurrenceDate: occurrence.date,
        source: "RECURRENCE",
        amountCents,
        bucket: "expense",
        label: recurrence.merchantName ?? "Recorrência confirmada",
        confidence: recurrence.confidence,
        estimated: true,
      });
    }
  }

  for (const installment of input.creditCardInstallments) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(installment.invoiceMonth) || !horizon.has(installment.invoiceMonth)) continue;
    const amountCents = toPositiveCents(installment.amount);
    if (amountCents === null) continue;
    const dueDate = installment.invoiceDueDate ? normalizeDateOnly(installment.invoiceDueDate) : null;
    if (dueDate && dueDate <= cutoffDay) continue;
    addPending(pending, {
      id: `card-installment:${installment.installmentId}`,
      groupId: `card-installment:${installment.installmentId}`,
      deduplicationKey: exactIdentity(installment.merchantName, dueDate, amountCents),
      overlapAmountCents: amountCents,
      month: installment.invoiceMonth,
      occurrenceDate: dueDate ?? `${installment.invoiceMonth}-01`,
      source: "CARD_INSTALLMENT",
      amountCents,
      bucket: "cash",
      label: `Parcela ${installment.number} de ${installment.merchantName ?? "compra"} no cartão`,
      confidence: 1,
      estimated: false,
    });
  }

  for (const installment of input.debtInstallments) {
    if (installment.paid) continue;
    const dueDate = normalizeDateOnly(installment.dueDate);
    if (dueDate <= cutoffDay || !horizon.has(dueDate.slice(0, 7))) continue;
    const principalCents = toPositiveCents(installment.principal) ?? 0;
    const interestCents = toPositiveCents(installment.interest) ?? 0;
    const penaltyCents = toPositiveCents(installment.penalty) ?? 0;
    const feeCents = toPositiveCents(installment.fee) ?? 0;
    const chargesCents = safeAdd(safeAdd(interestCents, penaltyCents), feeCents);
    const totalCents = safeAdd(principalCents, chargesCents);
    const debtGroupId = `debt-installment:${installment.installmentId}`;
    const debtIdentity = exactIdentity(installment.debtAccountName, dueDate, totalCents);
    if (principalCents > 0) {
      addPending(pending, {
        id: `debt-installment:${installment.installmentId}:principal`,
        groupId: debtGroupId,
        deduplicationKey: debtIdentity,
        overlapAmountCents: totalCents,
        month: dueDate.slice(0, 7),
        occurrenceDate: dueDate,
        source: "DEBT_INSTALLMENT",
        amountCents: principalCents,
        bucket: "cash",
        label: `Principal da parcela ${installment.number} de ${installment.debtAccountName ?? "dívida"}`,
        confidence: 1,
        estimated: false,
      });
    }
    if (chargesCents > 0) {
      addPending(pending, {
        id: `debt-installment:${installment.installmentId}:charges`,
        groupId: debtGroupId,
        deduplicationKey: debtIdentity,
        overlapAmountCents: totalCents,
        month: dueDate.slice(0, 7),
        occurrenceDate: dueDate,
        source: "DEBT_INSTALLMENT",
        amountCents: chargesCents,
        bucket: "expense",
        label: `Juros e encargos da parcela ${installment.number} de ${installment.debtAccountName ?? "dívida"}`,
        confidence: 1,
        estimated: false,
      });
    }
  }

  const precedence: Record<PendingItem["source"], number> = {
    CARD_INSTALLMENT: 0,
    DEBT_INSTALLMENT: 0,
    COMMITMENT: 1,
    RECURRENCE: 2,
    HISTORICAL_ESTIMATE: 3,
    PLANNED_INCOME: 4,
    SIMULATION: 5,
  };
  const groups = new Map<string, PendingItem[]>();
  for (const item of pending) {
    if (!groups.has(item.groupId)) groups.set(item.groupId, []);
    groups.get(item.groupId)!.push(item);
  }
  const exactGroups = new Map<string, PendingItem[]>();
  for (const group of groups.values()) {
    const key = group[0].deduplicationKey;
    if (key) {
      if (!exactGroups.has(key)) exactGroups.set(key, []);
      exactGroups.get(key)!.push(...group);
    }
  }
  const excludedGroups = new Set<string>();
  const diagnoses: ConflictDiagnosis[] = [];
  for (const matching of exactGroups.values()) {
    const distinctGroups = [...new Set(matching.map((item) => item.groupId))];
    if (distinctGroups.length < 2) continue;
    const groupPriority = (groupId: string) => {
      const item = groups.get(groupId)![0];
      return precedence[item.source];
    };
    distinctGroups.sort((a, b) => groupPriority(a) - groupPriority(b) || a.localeCompare(b));
    const winner = distinctGroups[0];
    for (const loser of distinctGroups.slice(1)) {
      if (groupPriority(loser) === groupPriority(winner)) continue;
      excludedGroups.add(loser);
      diagnoses.push({
        type: "POSSIBLE_OVERLAP",
        targetId: loser,
        duplicateOfId: winner,
        month: groups.get(winner)![0].month,
        reason: "Nome, data da ocorrência e valor coincidem exatamente; foi mantida a fonte com precedência maior.",
      });
    }
  }
  const remainingGroups = [...groups.entries()].filter(([groupId]) => !excludedGroups.has(groupId));
  const plannedSourceItems = remainingGroups.flatMap(([, values]) => values);
  diagnoses.push(...addPossibleOverlapDiagnoses(plannedSourceItems));
  const byId = new Map<string, PendingItem>();
  for (const item of plannedSourceItems) if (!byId.has(item.id)) byId.set(item.id, item);
  const plannedItems = [...byId.values()]
    .sort((a, b) => a.month.localeCompare(b.month) || a.occurrenceDate.localeCompare(b.occurrenceDate) || a.id.localeCompare(b.id))
    .map(toPlannedItem);
  diagnoses.sort((a, b) => a.month.localeCompare(b.month) || a.targetId.localeCompare(b.targetId));
  return { plannedItems, diagnoses };
}
