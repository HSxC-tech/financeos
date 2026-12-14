export type DuplicateReviewTransaction = {
  accountId: string;
  date: Date;
  amount: number;
  normalizedDescription: string | null;
  description: string;
};

export type DuplicateReviewCandidate = {
  accountId: string;
  parsedDate: Date | null;
  parsedAmount: number | null;
  normalizedDescription: string | null;
};

const DAY_MS = 86_400_000;

function keyFor(accountId: string, amount: number, normalizedDescription: string) {
  return `${accountId}\u0000${amount}\u0000${normalizedDescription}`;
}

export function buildDuplicateReviewIndex(transactions: DuplicateReviewTransaction[]) {
  const buckets = new Map<string, DuplicateReviewTransaction[]>();

  for (const transaction of transactions) {
    if (transaction.normalizedDescription === null) continue;
    const key = keyFor(transaction.accountId, transaction.amount, transaction.normalizedDescription);
    buckets.set(key, [...(buckets.get(key) ?? []), transaction]);
  }

  return {
    find(candidate: DuplicateReviewCandidate) {
      const { parsedDate, parsedAmount, normalizedDescription } = candidate;
      if (parsedDate === null || parsedAmount === null || normalizedDescription === null) return undefined;
      return buckets.get(keyFor(candidate.accountId, parsedAmount, normalizedDescription))
        ?.find((transaction) => Math.abs(transaction.date.getTime() - parsedDate.getTime()) <= DAY_MS);
    },
  };
}
