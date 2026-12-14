import assert from "node:assert/strict";
import test from "node:test";
import { Direction, TransactionType } from "@prisma/client";
import { buildReportsAnalytics, type ReportTransaction } from "@/lib/analytics/reporting";

test("relatorio aplica Top 10 mais Outros e exclui transferencias", () => {
  const transactions: ReportTransaction[] = Array.from({ length: 12 }, (_, index) => ({ id: `expense-${index}`, date: new Date(`2026-06-${String(index + 1).padStart(2, "0")}T12:00:00.000Z`), amount: index + 1, categoryId: `category-${index}`, category: { name: `Categoria ${index}` }, description: `Estabelecimento ${index}`, displayDescription: null, direction: Direction.OUT, type: TransactionType.EXPENSE, isTransfer: false }));
  transactions.push({ id: "transfer", date: new Date("2026-06-13T12:00:00.000Z"), amount: 999, categoryId: null, category: null, description: "Transferencia", displayDescription: null, direction: Direction.OUT, type: TransactionType.TRANSFER, isTransfer: true });
  const result = buildReportsAnalytics(transactions);
  assert.equal(result.categories.length, 11);
  assert.equal(result.categories.at(-1)?.label, "Outros");
  assert.equal(result.categories.reduce((sum, row) => sum + row.value, 0), 78);
  assert.equal(result.establishments.at(-1)?.transactionCount, 2);
  assert.equal(result.monthlyCategories[0].month, "2026-06");
});
