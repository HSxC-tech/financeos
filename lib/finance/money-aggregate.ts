import { Prisma } from "@prisma/client";

export type MoneyInput = Prisma.Decimal | string | number;

export function addMoney(values: MoneyInput[]): Prisma.Decimal {
  return values.reduce(
    (sum: Prisma.Decimal, value: MoneyInput) => sum.plus(new Prisma.Decimal(value)),
    new Prisma.Decimal(0)
  );
}

export function subtractMoney(left: MoneyInput, right: MoneyInput): Prisma.Decimal {
  return new Prisma.Decimal(left).minus(new Prisma.Decimal(right));
}

export function divideMoney(left: MoneyInput, right: MoneyInput, decimals = 8): string {
  const divisor = new Prisma.Decimal(right);
  if (divisor.isZero()) return new Prisma.Decimal(0).toFixed(decimals);
  return new Prisma.Decimal(left).dividedBy(divisor).toFixed(decimals);
}

export function moneyToView(value: MoneyInput): number {
  return Number(new Prisma.Decimal(value).toFixed(2));
}
