import { Prisma } from "@prisma/client";

export type MoneyInput = Prisma.Decimal | number | string | { toString(): string };

const decimalPlaces = 2;

export function toMoneyDecimal(value: MoneyInput): Prisma.Decimal {
  const normalized = normalizeMoneyString(value);
  return new Prisma.Decimal(normalized).toDecimalPlaces(decimalPlaces, Prisma.Decimal.ROUND_HALF_UP);
}

export function addMoney(values: MoneyInput[]): Prisma.Decimal {
  return values.reduce<Prisma.Decimal>((total, value) => total.plus(toMoneyDecimal(value)), new Prisma.Decimal(0));
}

export function subtractMoney(left: MoneyInput, right: MoneyInput): Prisma.Decimal {
  return toMoneyDecimal(left).minus(toMoneyDecimal(right)).toDecimalPlaces(decimalPlaces, Prisma.Decimal.ROUND_HALF_UP);
}

export function moneyToDatabaseString(value: MoneyInput): string {
  return toMoneyDecimal(value).toFixed(decimalPlaces);
}

export function formatMoneyBRL(value: MoneyInput): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(moneyToDatabaseString(value)));
}

function normalizeMoneyString(value: MoneyInput): string {
  if (value instanceof Prisma.Decimal) return value.toString();
  if (typeof value === "number") return String(value);

  const raw = String(value).trim();
  if (!raw) return "0";

  const cleaned = raw.replace(/[^\d,.-]/g, "");
  if (!cleaned) return "0";

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");

  if (lastComma > lastDot) {
    return cleaned.replace(/\./g, "").replace(",", ".");
  }

  return cleaned.replace(/,/g, "");
}
