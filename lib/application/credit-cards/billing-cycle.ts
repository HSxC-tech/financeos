export function resolveInvoiceMonth(input: { purchaseDate: Date | string; closingDay: number }): string {
  const d = typeof input.purchaseDate === "string" ? new Date(input.purchaseDate) : new Date(input.purchaseDate);
  const day = d.getUTCDate();
  let year = d.getUTCFullYear();
  let month = d.getUTCMonth() + 1;

  if (day > input.closingDay) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  const yearStr = String(year);
  const monthStr = String(month).padStart(2, "0");
  return `${yearStr}-${monthStr}`;
}

export function splitInstallments(totalCents: number, count: number): number[] {
  if (count <= 0) throw new Error("Número de parcelas deve ser maior que 0.");
  if (totalCents <= 0) throw new Error("Valor total deve ser maior que 0.");

  const baseCents = Math.floor(totalCents / count);
  const remainder = totalCents % count;

  const result: number[] = [];
  for (let i = 0; i < count; i++) {
    result.push(baseCents + (i < remainder ? 1 : 0));
  }
  return result;
}

export function getNextInvoiceMonth(currentInvoiceMonth: string): string {
  const [yearStr, monthStr] = currentInvoiceMonth.split("-");
  let year = parseInt(yearStr, 10);
  let month = parseInt(monthStr, 10) + 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, "0")}`;
}
