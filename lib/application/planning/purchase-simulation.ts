import { toMoneyDecimal, type MoneyInput } from "@/lib/finance/canonical-money";
import {
  buildMonthlyForecast,
  toCents,
  type ForecastInput,
  type ForecastPlannedItem,
  type MonthlyForecast,
} from "./monthly-forecast-service";

export type PurchaseSimulationInput = {
  totalAmount: MoneyInput;
  installments: number;
  firstMonth: string;
  horizonMonths: string[];
};

export type OutOfHorizonReport = {
  count: number;
  totalCents: number;
};

export type PurchaseSimulationResult = {
  items: ForecastPlannedItem[];
  outOfHorizon: OutOfHorizonReport | null;
  totalCents: number;
};

export type PurchaseForecastSnapshot = {
  engineInput: Omit<ForecastInput, "plannedItems">;
  horizonMonths: string[];
  accountsCount: number;
  basePlannedItems: ForecastPlannedItem[];
  lowBalancePlannedItems: ForecastPlannedItem[];
  highBalancePlannedItems: ForecastPlannedItem[];
  rangeAvailable: boolean;
};

export type PurchaseForecastScenarios = {
  simulatedMonths: MonthlyForecast[];
  simulatedLowBalanceMonths: MonthlyForecast[] | null;
  simulatedHighBalanceMonths: MonthlyForecast[] | null;
  outOfHorizon: OutOfHorizonReport | null;
};

export function calculatePurchaseForecastScenarios(
  snapshot: PurchaseForecastSnapshot,
  input: Omit<PurchaseSimulationInput, "horizonMonths">,
): PurchaseForecastScenarios {
  if (!Number.isInteger(snapshot.accountsCount) || snapshot.accountsCount < 1) {
    throw new Error("Não há saldo de conta disponível para calcular a simulação.");
  }

  const purchase = simulatePurchase({ ...input, horizonMonths: snapshot.horizonMonths });
  const simulatedMonths = buildMonthlyForecast({
    ...snapshot.engineInput,
    plannedItems: [...snapshot.basePlannedItems, ...purchase.items],
  });

  const simulatedLowBalanceMonths = snapshot.rangeAvailable
    ? buildMonthlyForecast({
        ...snapshot.engineInput,
        plannedItems: [...snapshot.lowBalancePlannedItems, ...purchase.items],
      })
    : null;
  const simulatedHighBalanceMonths = snapshot.rangeAvailable
    ? buildMonthlyForecast({
        ...snapshot.engineInput,
        plannedItems: [...snapshot.highBalancePlannedItems, ...purchase.items],
      })
    : null;

  return {
    simulatedMonths,
    simulatedLowBalanceMonths,
    simulatedHighBalanceMonths,
    outOfHorizon: purchase.outOfHorizon,
  };
}

function monthOffset(month: string, offset: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function assertConsecutiveHorizon(months: string[]): void {
  for (let i = 1; i < months.length; i++) {
    if (monthOffset(months[i - 1], 1) !== months[i]) {
      throw new Error("Meses do horizonte devem ser seis meses consecutivos.");
    }
  }
}

export function simulatePurchase(input: PurchaseSimulationInput): PurchaseSimulationResult {
  const { totalAmount, installments, firstMonth, horizonMonths } = input;

  if (!Array.isArray(horizonMonths) || horizonMonths.length !== 6) {
    throw new Error("Horizonte de meses deve ter exatamente seis meses.");
  }
  assertConsecutiveHorizon(horizonMonths);

  if (typeof firstMonth !== "string" || firstMonth.trim() === "") {
    throw new Error("Mês da primeira parcela é obrigatório.");
  }
  if (!horizonMonths.includes(firstMonth)) {
    throw new Error("Mês da primeira parcela deve estar entre os seis meses projetados.");
  }

  if (!Number.isInteger(installments) || installments < 1 || installments > 60) {
    throw new Error("Quantidade de parcelas deve ser um inteiro entre 1 e 60.");
  }

  const decimal = toMoneyDecimal(totalAmount);
  if (!decimal.isFinite() || decimal.isNegative() || decimal.isZero()) {
    throw new Error("Valor total deve ser BRL positivo.");
  }
  const totalCents = toCents(totalAmount);
  if (totalCents <= 0) {
    throw new Error("Valor total deve ser BRL positivo.");
  }

  const quotient = Math.floor(totalCents / installments);
  const remainder = totalCents % installments;

  const horizonSet = new Set(horizonMonths);
  const items: ForecastPlannedItem[] = [];
  let outOfHorizonCount = 0;
  let outOfHorizonCents = 0;

  for (let i = 0; i < installments; i++) {
    const month = monthOffset(firstMonth, i);
    const amountCents = i < remainder ? quotient + 1 : quotient;

    if (horizonSet.has(month)) {
      items.push({
        id: `simulation:${month}:${i}`,
        month,
        label: "Simulação de compra",
        direction: "OUT",
        amountCents,
        source: "SIMULATION",
        estimated: true,
        confidence: 0,
        bucket: "expense",
      });
    } else {
      outOfHorizonCount++;
      outOfHorizonCents += amountCents;
    }
  }

  return {
    items,
    outOfHorizon: outOfHorizonCount > 0 ? { count: outOfHorizonCount, totalCents: outOfHorizonCents } : null,
    totalCents,
  };
}
