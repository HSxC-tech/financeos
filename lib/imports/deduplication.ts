import { normalizeDescription } from "@/lib/finance/normalizer";

export type DuplicateCandidate = { accountId: string; date: Date; amount: number; normalizedDescription: string | null };

export function duplicateReason(input: DuplicateCandidate, existing: DuplicateCandidate[]): string | null {
  const amount = Math.abs(input.amount).toFixed(2);
  const date = input.date.toISOString().slice(0, 10);
  const description = normalizeDescription(input.normalizedDescription || "");
  return existing.some((item) => item.accountId === input.accountId && Math.abs(item.amount).toFixed(2) === amount && item.date.toISOString().slice(0, 10) === date && normalizeDescription(item.normalizedDescription || "") === description)
    ? "same_account_date_amount_description"
    : null;
}
