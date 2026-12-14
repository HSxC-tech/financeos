export function normalizeDescription(description: string): string {
  return description
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/** Deterministic display cleanup for bank exports; never changes the raw field. */
export function formatBankDescription(description: string): string {
  const compact = description.replace(/[\r\n*]+/g, " ").replace(/\s+/g, " ").trim();
  const rendimento = /^(?:prov\s+)?rendimento\s+\d+\s+([a-z]{4,}\d+)$/i.exec(compact);
  if (rendimento) return `Rendimento ${rendimento[1].toUpperCase()}`;
  return compact.replace(/\b([a-z]{4,}\d+)\b/gi, (value) => value.toUpperCase());
}

export function getCompetenceMonth(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}
