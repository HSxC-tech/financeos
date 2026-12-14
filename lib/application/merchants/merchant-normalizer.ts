export function normalizeMerchantCandidate(input: string): string {
  if (!input) return "";
  return input
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[*_#\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
