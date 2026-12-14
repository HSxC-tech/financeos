import { Direction, TransactionType } from "@prisma/client";

export const SUPPORTED_SIMPLE_TYPES: TransactionType[] = [
  TransactionType.INCOME,
  TransactionType.EXPENSE,
];

export function isSupportedForSignInference(type: TransactionType): boolean {
  return SUPPORTED_SIMPLE_TYPES.includes(type);
}

export function inferTransactionType(amount: number): TransactionType {
  return amount >= 0 ? TransactionType.INCOME : TransactionType.EXPENSE;
}

export function inferDirection(amount: number): Direction {
  return amount >= 0 ? Direction.IN : Direction.OUT;
}

export function inferFromAmount(amount: number): { type: TransactionType; direction: Direction } {
  return {
    type: inferTransactionType(amount),
    direction: inferDirection(amount),
  };
}

export function toCanonicalAmount(signedAmount: number): number {
  return Math.abs(signedAmount);
}
