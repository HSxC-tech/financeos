import { Prisma } from "@prisma/client";

export type BudgetLimitInput =
  | { fixedAmount: string | number; income?: undefined; percentage?: undefined }
  | { income: string | number; percentage: string | number; fixedAmount?: undefined };

export function resolveBudgetLimit(input: BudgetLimitInput): Prisma.Decimal {
  if (input.fixedAmount !== undefined) {
    if ("income" in input && (input as Record<string, unknown>).income !== undefined) {
      throw new Error("Escolha apenas uma forma: valor fixo OU percentual sobre renda.");
    }
    const fixed = new Prisma.Decimal(input.fixedAmount.toString());
    if (fixed.isNegative() || fixed.isZero()) {
      throw new Error("O valor fixo deve ser positivo.");
    }
    return fixed;
  }

  if (input.income !== undefined && input.percentage !== undefined) {
    const income = new Prisma.Decimal(input.income.toString());
    const pct = new Prisma.Decimal(input.percentage.toString());

    if (income.isNegative() || income.isZero()) {
      throw new Error("A renda base deve ser positiva.");
    }
    if (pct.lessThan(0.01) || pct.greaterThan(100)) {
      throw new Error("O percentual deve estar entre 0.01 e 100.");
    }

    return income.mul(pct).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  }

  throw new Error("Escolha apenas uma forma: valor fixo OU percentual sobre renda.");
}
