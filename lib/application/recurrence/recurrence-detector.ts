export type RecurrenceCadence = "WEEKLY" | "MONTHLY";

export type RecurrenceCandidate = {
  cadence: RecurrenceCadence;
  medianIntervalDays: number;
  medianAmountCents: number;
  confidence: number;
  transactionIds: string[];
};

export type CandidateInputRow = {
  id: string;
  date: Date;
  amountCents: number;
  isTransfer?: boolean;
  isRefund?: boolean;
  isConfirmed?: boolean;
};

export function detectCadence(rows: CandidateInputRow[]): RecurrenceCandidate | null {
  const valid = rows
    .filter(
      (r) =>
        r.isConfirmed !== false &&
        !r.isTransfer &&
        !r.isRefund &&
        Number.isFinite(r.amountCents) &&
        r.amountCents > 0
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  if (valid.length < 3) return null;

  const intervals: number[] = [];
  for (let i = 1; i < valid.length; i++) {
    const diffMs = valid[i].date.getTime() - valid[i - 1].date.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    intervals.push(diffDays);
  }

  const medianInterval = getMedian(intervals);
  const amounts = valid.map((r) => r.amountCents);
  const medianAmount = getMedian(amounts);

  const maxAllowedDev = Math.max(500, Math.round(medianAmount * 0.1));
  const amountsValid = amounts.every((a) => Math.abs(a - medianAmount) <= maxAllowedDev);
  if (!amountsValid) return null;

  if (valid.length >= 4 && medianInterval >= 6 && medianInterval <= 8) {
    const extra = valid.length - 4;
    const confidence = extra >= 2 ? 1 : extra === 1 ? 0.85 : 0.7;
    return {
      cadence: "WEEKLY",
      medianIntervalDays: medianInterval,
      medianAmountCents: medianAmount,
      confidence,
      transactionIds: valid.map((r) => r.id),
    };
  }

  const distinctMonths = new Set(valid.map((r) => r.date.toISOString().slice(0, 7)));
  if (
    valid.length >= 3 &&
    distinctMonths.size >= 3 &&
    medianInterval >= 25 &&
    medianInterval <= 35
  ) {
    const extra = valid.length - 3;
    const confidence = extra >= 2 ? 1 : extra === 1 ? 0.85 : 0.7;
    return {
      cadence: "MONTHLY",
      medianIntervalDays: medianInterval,
      medianAmountCents: medianAmount,
      confidence,
      transactionIds: valid.map((r) => r.id),
    };
  }

  return null;
}

function getMedian(numbers: number[]): number {
  if (numbers.length === 0) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 !== 0) {
    return sorted[mid];
  }
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}
