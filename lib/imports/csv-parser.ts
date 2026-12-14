export type ParsedCsvTransaction = {
  date: Date;
  description: string;
  amount: number;
  raw: Record<string, string>;
  rowNumber: number;
};

export type ParsedMappedCsvRow = ParsedCsvTransaction & {
  history: string;
  externalId?: string | null;
  balanceAfter: number | null;
  valid: boolean;
  errors: string[];
};

export type CsvColumnMapping = {
  date: string;
  description: string;
  amount?: string;
  debit?: string;
  credit?: string;
  history?: string;
  balance?: string;
};

export function parseSimpleCsv(content: string): ParsedCsvTransaction[] {
  return parseMappedCsv(content, inferColumnMapping(getCsvHeaders(content))).filter((row) => row.valid);
}

export function getCsvHeaders(content: string): string[] {
  return findHeaderRow(content).headers;
}

export function getCsvDelimiter(content: string): "," | ";" | "\t" {
  return findHeaderRow(content).delimiter;
}

export function decodeCsv(buffer: ArrayBuffer): string {
  const utf8 = new TextDecoder("utf-8").decode(buffer);
  return utf8.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(buffer) : utf8;
}

export function parseMappedCsv(content: string, mapping: CsvColumnMapping): ParsedMappedCsvRow[] {
  const lines = content.split(/\r?\n/);
  const headerRow = findHeaderRow(content);
  if (headerRow.lineIndex < 0) return [];
  const headers = headerRow.headers.map(normalizeHeader);

  return lines.slice(headerRow.lineIndex + 1).flatMap((line, index) => {
    if (!line.trim()) return [];
    const values = parseCsvLine(line, headerRow.delimiter);
    const raw = Object.fromEntries(headers.map((header, valueIndex) => [header, values[valueIndex] || ""]));
    const description = getValue(raw, mapping.description);
    const date = parseDate(getValue(raw, mapping.date));
    const amount = resolveAmount(raw, mapping);
    const balanceAfter = mapping.balance ? parseMoney(getValue(raw, mapping.balance)) : Number.NaN;
    const errors = [
      ...(description ? [] : ["missing_description"]),
      ...(Number.isFinite(amount) ? [] : ["invalid_amount"]),
      ...(!Number.isNaN(date.getTime()) ? [] : ["invalid_date"]),
    ];

    return [{ date, description, history: mapping.history ? getValue(raw, mapping.history) : "", balanceAfter: Number.isFinite(balanceAfter) ? balanceAfter : null, amount, raw, rowNumber: headerRow.lineIndex + index + 2, valid: errors.length === 0, errors }];
  });
}

export function detectDelimiter(headerLine: string): "," | ";" | "\t" {
  const commaCount = countUnquoted(headerLine, ",");
  const semicolonCount = countUnquoted(headerLine, ";");
  const tabCount = countUnquoted(headerLine, "\t");
  if (tabCount > commaCount && tabCount > semicolonCount) return "\t";
  return semicolonCount > commaCount ? ";" : ",";
}

export function inferColumnMapping(headers: string[]): CsvColumnMapping {
  const find = (aliases: string[]) => aliases.flatMap((alias) => headers.filter((header) => normalizeHeader(header) === alias))[0] || "";
  return {
    date: find(["date", "data", "data lancamento", "data da transacao", "data transacao", "posted_at", "created_at"]),
    description: find(["description", "descricao", "descricao do lancamento", "historico", "memo", "lancamento", "nome"]),
    amount: find(["amount", "valor", "value", "valor r", "valor rs", "valor da transacao", "valor original"]),
    debit: find(["debit", "debito", "saida", "valor debito"]),
    credit: find(["credit", "credito", "entrada", "valor credito"]),
    history: find(["historico", "history", "tipo", "origem"]),
    balance: find(["saldo", "balance", "saldo final"]),
  };
}

function findHeaderRow(content: string): { headers: string[]; delimiter: "," | ";" | "\t"; lineIndex: number } {
  const lines = content.split(/\r?\n/);
  let fallback = { headers: [] as string[], delimiter: "," as "," | ";" | "\t", lineIndex: -1 };
  let best: { headers: string[]; delimiter: "," | ";" | "\t"; lineIndex: number; score: number } | null = null;

  for (let lineIndex = 0; lineIndex < Math.min(lines.length, 50); lineIndex += 1) {
    const line = lines[lineIndex];
    if (!line.trim()) continue;
    const delimiter = detectDelimiter(line);
    const headers = parseCsvLine(line, delimiter).map((value) => value.trim());
    if (fallback.lineIndex < 0) fallback = { headers, delimiter, lineIndex };
    if (headers.length < 2) continue;

    const mapping = inferColumnMapping(headers);
    const score =
      (mapping.date ? 4 : 0) +
      (mapping.description ? 4 : 0) +
      (mapping.amount ? 3 : 0) +
      (mapping.debit ? 2 : 0) +
      (mapping.credit ? 2 : 0);
    if (!best || score > best.score) best = { headers, delimiter, lineIndex, score };
  }

  return best && best.score >= 11 ? best : fallback;
}

function resolveAmount(raw: Record<string, string>, mapping: CsvColumnMapping): number {
  if (mapping.amount) return parseMoney(getValue(raw, mapping.amount));
  const debit = parseMoney(getValue(raw, mapping.debit || ""));
  const credit = parseMoney(getValue(raw, mapping.credit || ""));
  if (!Number.isFinite(debit) && !Number.isFinite(credit)) return Number.NaN;
  return (Number.isFinite(credit) ? credit : 0) - (Number.isFinite(debit) ? debit : 0);
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const values: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];
    if (char === '"' && quoted && next === '"') { current += '"'; index += 1; continue; }
    if (char === '"') { quoted = !quoted; continue; }
    if (char === delimiter && !quoted) { values.push(current.trim()); current = ""; continue; }
    current += char;
  }
  values.push(current.trim());
  return values;
}

function countUnquoted(value: string, target: string) {
  let quoted = false;
  let count = 0;
  for (const char of value) { if (char === '"') quoted = !quoted; else if (!quoted && char === target) count += 1; }
  return count;
}

function normalizeHeader(header: string): string {
  return header.replace(/^\uFEFF/, "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function getValue(raw: Record<string, string>, key: string): string {
  return raw[normalizeHeader(key)]?.trim() || "";
}

function parseMoney(value: string): number {
  const cleaned = value.replace(/[^\d,.-]/g, "");
  const normalized = cleaned.includes(",") ? cleaned.replace(/\./g, "").replace(",", ".") : cleaned;
  return normalized ? Number(normalized) : Number.NaN;
}

function parseDate(value: string): Date {
  const brDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (brDate) return new Date(`${brDate[3]}-${brDate[2]}-${brDate[1]}T12:00:00.000Z`);
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (isoDate) return new Date(`${isoDate[1]}-${isoDate[2]}-${isoDate[3]}T12:00:00.000Z`);
  return new Date(value);
}
