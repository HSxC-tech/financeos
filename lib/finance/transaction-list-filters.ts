import { Prisma, TransactionStatus, TransactionType } from "@prisma/client";
import { normalizeDescription } from "@/lib/finance/normalizer";
import { calculatePagination, paginationSchema } from "@/lib/finance/pagination";
import { getPeriodDateWhere, type PeriodFilter, type PeriodPreset } from "@/lib/finance/period-filter";

type QueryValue = string | string[] | undefined;
export type TransactionListQuery = Record<string, QueryValue>;

const presets: PeriodPreset[] = ["today", "week", "month", "prev_month", "quarter", "half", "year", "custom"];

function valueOf(value: QueryValue) {
  return Array.isArray(value) ? value[0] : value;
}

export function resolveTransactionListFilters(query: TransactionListQuery, now = new Date()) {
  const legacyMonth = valueOf(query.month) || "";
  const periodValue = valueOf(query.period);
  const preset = presets.includes(periodValue as PeriodPreset)
    ? periodValue as PeriodPreset
    : /^\d{4}-\d{2}$/.test(legacyMonth) ? "custom" : "month";
  const period: PeriodFilter = preset === "custom" && /^\d{4}-\d{2}$/.test(legacyMonth)
    ? { preset, from: `${legacyMonth}-01`, to: `${legacyMonth}-${new Date(Date.UTC(Number(legacyMonth.slice(0, 4)), Number(legacyMonth.slice(5, 7)), 0)).getUTCDate().toString().padStart(2, "0")}` }
    : { preset, from: valueOf(query.from), to: valueOf(query.to) };
  const parsedPagination = paginationSchema.parse({ page: valueOf(query.page), pageSize: valueOf(query.pageSize) });
  const typeValue = valueOf(query.type);
  const statusValue = valueOf(query.status);

  return {
    accountIds: (valueOf(query.accounts) || "").split(",").filter(Boolean),
    categoryId: valueOf(query.category) || "",
    type: Object.values(TransactionType).includes(typeValue as TransactionType) ? typeValue as TransactionType : undefined,
    status: Object.values(TransactionStatus).includes(statusValue as TransactionStatus) ? statusValue as TransactionStatus : undefined,
    search: valueOf(query.q)?.trim() || "",
    transactionIds: (valueOf(query.ids) || "").split(",").filter(Boolean),
    period,
    dateWhere: getPeriodDateWhere(period, now),
    ...parsedPagination,
  };
}

export function buildTransactionListWhere(userId: string, accountIds: string[], filters: ReturnType<typeof resolveTransactionListFilters>): Prisma.TransactionWhereInput {
  return {
    userId,
    accountId: { in: accountIds },
    deletedAt: null,
    ...(filters.transactionIds.length ? { id: { in: filters.transactionIds } } : {}),
    ...(filters.dateWhere ? { date: filters.dateWhere } : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(filters.type ? { type: filters.type } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.search ? { normalizedDescription: { contains: normalizeDescription(filters.search) } } : {}),
  };
}

export function resolveTransactionPagination(total: number, filters: ReturnType<typeof resolveTransactionListFilters>) {
  return calculatePagination(total, filters.page, filters.pageSize);
}
