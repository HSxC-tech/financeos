// Filtros compartilhados para dashboard e relatórios
// Parser/serializador de URL, validação e defaults seguros

import { z } from "zod";
import { TransactionStatus } from "@prisma/client";

// Tipos de filtros
export type AccountFilter = {
  accountIds?: string[];
};

export type PeriodFilter = {
  startDate: string;
  endDate: string;
};

export type ComparisonFilter = {
  compareWith?: "previous" | "yearAgo";
};

export type GranularityFilter = {
  granularity: "daily" | "monthly";
};

export type StatusFilter = {
  status?: "confirmed" | "reviewing" | "pending" | "ignored";
};

export type AnalyticsFilters = AccountFilter &
  PeriodFilter &
  ComparisonFilter &
  GranularityFilter &
  StatusFilter;

export function resolveTransactionStatus(status: AnalyticsFilters["status"]): TransactionStatus | undefined {
  const map: Partial<Record<NonNullable<AnalyticsFilters["status"]>, TransactionStatus>> = {
    confirmed: TransactionStatus.CONFIRMED,
    reviewing: TransactionStatus.NEEDS_REVIEW,
    pending: TransactionStatus.PENDING,
    ignored: TransactionStatus.IGNORED,
  };
  return status ? map[status] : undefined;
}

// Schema de validação de URL - todos opcionais pois o parser fornece defaults
const FiltersSchema = z.object({
  accounts: z.string().optional(),
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inicial inválida").optional(),
  end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data final inválida").optional(),
  compare: z.enum(["previous", "yearAgo"]).optional(),
  granularity: z.enum(["daily", "monthly"]).optional(),
  status: z.enum(["confirmed", "reviewing", "pending", "ignored"]).optional(),
});

// Validação de período
const MAX_PERIOD_MONTHS = 24;
const MAX_DAY_WINDOW = 366;

function validatePeriod(startDate: Date, endDate: Date): { valid: boolean; error?: string } {
  if (startDate > endDate) {
    return { valid: false, error: "Data inicial deve ser anterior ou igual à data final" };
  }

  const diffTime = endDate.getTime() - startDate.getTime();
  const diffDays = diffTime / (1000 * 60 * 60 * 24);

  if (diffDays > MAX_DAY_WINDOW) {
    return { valid: false, error: `Janela máxima de ${MAX_DAY_WINDOW} dias excedida` };
  }

  // Use UTC for month calculation to avoid timezone issues
  const startYear = startDate.getUTCFullYear();
  const startMonth = startDate.getUTCMonth();
  const endYear = endDate.getUTCFullYear();
  const endMonth = endDate.getUTCMonth();
  const monthsDiff = (endYear - startYear) * 12 + (endMonth - startMonth);

  if (monthsDiff > MAX_PERIOD_MONTHS) {
    return { valid: false, error: `Período máximo de ${MAX_PERIOD_MONTHS} meses excedido` };
  }

  return { valid: true };
}

// Export validatePeriod for testing
export { validatePeriod };

// Defaults seguros - use UTC dates
function getDefaultStartDate(): string {
  const date = new Date();
  date.setUTCMonth(date.getUTCMonth() - 1);
  date.setUTCDate(1);
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString().split("T")[0];
}

function getDefaultEndDate(): string {
  const date = new Date();
  date.setUTCMonth(date.getUTCMonth() + 1);
  date.setUTCDate(0);
  date.setUTCHours(23, 59, 59, 999);
  return date.toISOString().split("T")[0];
}

export const DEFAULT_FILTERS: AnalyticsFilters = {
  startDate: getDefaultStartDate(),
  endDate: getDefaultEndDate(),
  granularity: "monthly",
};

// Parser de URL
export function parseFiltersFromUrl(searchParams: Record<string, string | string[] | undefined>): AnalyticsFilters {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === "string") {
      params[key] = value;
    }
  }

  const parsed = FiltersSchema.safeParse(params);

  if (!parsed.success) {
    return { ...DEFAULT_FILTERS };
  }

  const { accounts, start, end, compare, granularity, status } = parsed.data;

  const startDate = start || DEFAULT_FILTERS.startDate;
  const endDate = end || DEFAULT_FILTERS.endDate;

  const periodValidation = validatePeriod(new Date(startDate + "T00:00:00Z"), new Date(endDate + "T00:00:00Z"));
  if (!periodValidation.valid) {
    return { ...DEFAULT_FILTERS };
  }

  const filters: AnalyticsFilters = {
    accountIds: accounts ? accounts.split(",").filter(Boolean) : undefined,
    startDate,
    endDate,
    compareWith: compare,
    granularity: granularity || DEFAULT_FILTERS.granularity,
    status: status as AnalyticsFilters["status"],
  };

  return filters;
}

// Serializador para URL
export function serializeFiltersToUrl(filters: AnalyticsFilters): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.accountIds && filters.accountIds.length > 0) {
    params.set("accounts", filters.accountIds.join(","));
  }

  params.set("start", filters.startDate);
  params.set("end", filters.endDate);

  if (filters.compareWith) {
    params.set("compare", filters.compareWith);
  }

  if (filters.granularity !== DEFAULT_FILTERS.granularity) {
    params.set("granularity", filters.granularity);
  }

  if (filters.status && filters.status !== "confirmed") {
    params.set("status", filters.status);
  }

  return params;
}

// Limpar filtros (remover todos os parâmetros)
export function clearFilters(basePath: string): string {
  return basePath;
}

// Formatar data para PT-BR
export function formatDatePTBR(dateString: string): string {
  if (!dateString) return "";
  const date = new Date(dateString + "T00:00:00Z");
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

// Formatar período para exibição
export function formatPeriodDisplay(startDate: string, endDate: string): string {
  const start = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T00:00:00Z");

  const startFormatted = formatDatePTBR(startDate);
  const endFormatted = formatDatePTBR(endDate);

  if (start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear()) {
    return `Período: ${startFormatted}`;
  }

  return `Período: ${startFormatted} a ${endFormatted}`;
}

export function resolveComparisonPeriod(
  comparison: NonNullable<AnalyticsFilters["compareWith"]>,
  startDate: string,
  endDate: string,
): { startDate: string; endDate: string } {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const duration = end.getTime() - start.getTime();

  if (comparison === "previous") {
    const comparisonEnd = new Date(start);
    comparisonEnd.setUTCDate(comparisonEnd.getUTCDate() - 1);
    const comparisonStart = new Date(comparisonEnd.getTime() - duration);
    return {
      startDate: comparisonStart.toISOString().slice(0, 10),
      endDate: comparisonEnd.toISOString().slice(0, 10),
    };
  }

  const comparisonStart = new Date(start);
  comparisonStart.setUTCFullYear(comparisonStart.getUTCFullYear() - 1);
  const comparisonEnd = new Date(comparisonStart.getTime() + duration);
  return {
    startDate: comparisonStart.toISOString().slice(0, 10),
    endDate: comparisonEnd.toISOString().slice(0, 10),
  };
}

// Obter atalhos de período
export const PERIOD_SHORTCUTS = [
  { label: "Últimos 7 dias", value: "last-7-days" },
  { label: "Últimos 30 dias", value: "last-30-days" },
  { label: "Este mês", value: "this-month" },
  { label: "Último mês", value: "last-month" },
  { label: "Últimos 3 meses", value: "last-3-months" },
  { label: "Últimos 6 meses", value: "last-6-months" },
  { label: "Este ano", value: "this-year" },
] as const;

export type PeriodShortcut = typeof PERIOD_SHORTCUTS[number]["value"];

// Resolver atalho para período - use UTC dates to avoid timezone issues
export function resolveShortcut(shortcut: PeriodShortcut, today = new Date()): { start: string; end: string } {
  // Create UTC date at noon to avoid DST issues
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 12, 0, 0));
  end.setUTCHours(23, 59, 59, 999);

  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 12, 0, 0));

  switch (shortcut) {
    case "last-7-days":
      start.setUTCDate(end.getUTCDate() - 6);
      start.setUTCHours(0, 0, 0, 0);
      break;
    case "last-30-days":
      start.setUTCDate(end.getUTCDate() - 29);
      start.setUTCHours(0, 0, 0, 0);
      break;
    case "this-month":
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      // end should be last day of current month
      end.setUTCDate(1);
      end.setUTCMonth(end.getUTCMonth() + 1);
      end.setUTCDate(0);
      end.setUTCHours(23, 59, 59, 999);
      break;
    case "last-month":
      start.setUTCMonth(end.getUTCMonth() - 1);
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCDate(0); // last day of previous month
      end.setUTCHours(23, 59, 59, 999);
      break;
    case "last-3-months":
      start.setUTCMonth(end.getUTCMonth() - 2);
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      break;
    case "last-6-months":
      start.setUTCMonth(end.getUTCMonth() - 5);
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      break;
    case "this-year":
      start.setUTCMonth(0);
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      break;
  }

  return {
    start: start.toISOString().split("T")[0],
    end: end.toISOString().split("T")[0],
  };
}
