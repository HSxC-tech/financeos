function normalizeMoney(value: number | string): number {
  const normalized = typeof value === 'string' ? parseFloat(value.replace(',', '.')) : Number(value);
  if (isNaN(normalized)) {
    throw new Error('Invalid numeric value');
  }
  return Math.round((normalized + Number.EPSILON) * 100) / 100;
}

export function validateSplitAmounts(total: number | string, splits: Array<number | string>): { ok: true } | { ok: false; error: string } {
  if (!Array.isArray(splits)) {
    return { ok: false, error: 'Splits must be an array' };
  }

  const totalNormalized = normalizeMoney(total);
  let sumCents = 0;
  const totalCents = Math.round(totalNormalized * 100);

  for (const split of splits) {
    const value = normalizeMoney(split);
    if (value <= 0) {
      return { ok: false, error: 'Split amounts must be positive' };
    }
    sumCents += Math.round(value * 100);
  }

  if (sumCents === totalCents) {
    return { ok: true };
  }

  return { ok: false, error: 'Split amounts do not match total' };
}
