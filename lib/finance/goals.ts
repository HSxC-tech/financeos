import { toNumber } from "@/lib/finance/money";

export function calculateGoalProgress(target: unknown, contributions: { amount: unknown }[]) {
  const targetAmount = toNumber(target); const currentAmount = contributions.reduce((total, item) => total + toNumber(item.amount), 0);
  return { currentAmount, displayedAmount: Math.min(currentAmount, targetAmount), progress: targetAmount > 0 ? Math.min(currentAmount / targetAmount, 1) : 0 };
}
