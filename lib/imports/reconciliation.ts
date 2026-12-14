export type BalanceRow = { amount: number; balanceAfter: number | null; rowNumber?: number };
export type ReconciliationResult = { checked: number; discrepancies: { rowNumber?: number; expected: number; actual: number }[] };

export function reconcileBalances(rows: BalanceRow[], tolerance = 0.01): ReconciliationResult {
  let previous: number | null = null;
  let checked = 0;
  const discrepancies: ReconciliationResult["discrepancies"] = [];
  for (const row of rows) {
    if (previous !== null && row.balanceAfter !== null) {
      checked += 1;
      const expected = previous + row.amount;
      if (Math.abs(expected - row.balanceAfter) > tolerance) discrepancies.push({ rowNumber: row.rowNumber, expected, actual: row.balanceAfter });
    }
    if (row.balanceAfter !== null) previous = row.balanceAfter;
  }
  return { checked, discrepancies };
}
