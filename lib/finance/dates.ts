export const financeTimeZone = "America/Sao_Paulo";

export function competenceMonthFromDate(input: Date | string): string {
  const date = typeof input === "string" ? parseDateOnly(input) : input;

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date for competence month");
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: financeTimeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  if (!year || !month) {
    throw new Error("Could not derive competence month");
  }

  return `${year}-${month}`;
}

export function currentCompetenceMonth(now = new Date()): string {
  return competenceMonthFromDate(now);
}

export function formatDateBR(value: Date | string): string {
  const date = typeof value === "string" ? parseDateOnly(value) : value;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: financeTimeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function parseDateOnly(value: string): Date {
  const trimmed = value.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);

  if (dateOnly) {
    const [, year, month, day] = dateOnly;
    return new Date(`${year}-${month}-${day}T12:00:00.000Z`);
  }

  return new Date(trimmed);
}
