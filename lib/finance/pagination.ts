import { z } from "zod";

export const VALID_PAGE_SIZES = [20, 50, 100] as const;
export type PageSize = (typeof VALID_PAGE_SIZES)[number];

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  pageSize: z.enum(["20", "50", "100"]).catch("20").default("20").transform((val) => Number(val) as PageSize),
});

export interface PaginationState {
  page: number;
  pageSize: PageSize;
  total: number;
  totalPages: number;
}

export function calculatePagination(total: number, page: number, pageSize: PageSize): PaginationState {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);
  return {
    page: currentPage,
    pageSize,
    total,
    totalPages,
  };
}
