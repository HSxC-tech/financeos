import { createHash } from "node:crypto";
import { calculateMonthlySummary } from "@/lib/finance/calculations";

type SnapshotTransaction = Parameters<typeof calculateMonthlySummary>[0][number] & { id: string; date: Date };

export function buildMonthlySnapshot(month: string, transactions: SnapshotTransaction[]) {
  const sourceIds = transactions.map((item) => item.id).sort();
  const fingerprint = createHash("sha256").update(JSON.stringify(transactions.map((item) => [item.id, item.date.toISOString(), String(item.amount), item.status]).sort())).digest("hex");
  return { calculationVersion: 1, month, sourceIds, sourceCount: sourceIds.length, fingerprint, summary: calculateMonthlySummary(transactions) };
}
