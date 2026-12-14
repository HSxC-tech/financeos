import type { Prisma } from "@prisma/client";

export type ReviewFilter = "all" | "review" | "duplicates" | "ready" | "ignored" | "invalid";

export const reviewFilters: { value: ReviewFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "review", label: "Para revisar" },
  { value: "duplicates", label: "Possíveis duplicatas" },
  { value: "ready", label: "Prontas" },
  { value: "ignored", label: "Ignoradas" },
  { value: "invalid", label: "Inválidas" },
];

export function reviewFilterWhere(filter: string): Prisma.ImportedTransactionWhereInput {
  if (filter === "review") return { needsReview: true };
  if (filter === "duplicates") return { duplicateReason: { not: null } };
  if (filter === "ready") return { needsReview: false, isValid: true, ignored: false };
  if (filter === "ignored") return { ignored: true };
  if (filter === "invalid") return { isValid: false };
  return {};
}

export function buildReviewSearchWhere(rawSearch: string): Prisma.ImportedTransactionWhereInput {
  const searchTerm = rawSearch.trim();
  if (!searchTerm) return {};
  const amountSearch = /^-?[\d.]+(?:,[\d]+)?$/.test(searchTerm)
    ? Number(searchTerm.includes(",") ? searchTerm.replace(/\./g, "").replace(",", ".") : searchTerm)
    : Number.NaN;
  const brDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(searchTerm);
  const searchDate = brDate ? new Date(`${brDate[3]}-${brDate[2]}-${brDate[1]}T12:00:00.000Z`) : null;
  return {
    OR: [
      { parsedDescription: { contains: searchTerm, mode: "insensitive" } },
      { history: { contains: searchTerm, mode: "insensitive" } },
      ...(Number.isFinite(amountSearch) ? [{ parsedAmount: { equals: amountSearch } }] : []),
      ...(searchDate ? [{ parsedDate: { gte: searchDate, lt: new Date(searchDate.getTime() + 86400000) } }] : []),
    ],
  };
}
