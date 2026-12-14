import { toNumber } from "@/lib/finance/money";

export function calculateBudgetProgress(limit: unknown, actual: unknown) {
  const planned = toNumber(limit); const spent = toNumber(actual); const remaining = planned - spent;
  return { planned, actual: spent, remaining, overBudget: remaining < 0, utilization: planned > 0 ? spent / planned : 0 };
}
