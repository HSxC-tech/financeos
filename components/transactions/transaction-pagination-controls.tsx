"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { VALID_PAGE_SIZES } from "@/lib/finance/pagination";
import { Button, Select } from "@/components/elements/primitives";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = {
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
  exportParams: [string, string][];
};

export function TransactionPaginationControls({
  total,
  page,
  totalPages,
  pageSize,
  exportParams,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();


  const handlePageSizeChange = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newPageSize = String(formData.get("pageSize") || pageSize);
    const params = new URLSearchParams(exportParams);
    params.set("page", "1");
    params.set("pageSize", newPageSize);
    startTransition(() => {
      router.push(`/transactions?${params.toString()}`, { scroll: false });
    });
  };

  const prevParams = new URLSearchParams(exportParams);
  prevParams.set("page", String(Math.max(1, page - 1)));
  prevParams.set("pageSize", String(pageSize));
  const prevHref = `/transactions?${prevParams.toString()}`;

  const nextParams = new URLSearchParams(exportParams);
  nextParams.set("page", String(Math.min(totalPages, page + 1)));
  nextParams.set("pageSize", String(pageSize));
  const nextHref = `/transactions?${nextParams.toString()}`;

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-neutral-600" aria-label="Paginação de transações">
      <span>
        <strong className="font-semibold text-neutral-900">{total}</strong> transações · Página {page} de {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <Link
          href={prevHref}
          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border border-neutral-300 bg-white hover:bg-neutral-50 ${page <= 1 ? "opacity-50 pointer-events-none" : ""}`}
          aria-disabled={page <= 1}
        >
          <ChevronLeft className="size-4" aria-hidden />
          Anterior
        </Link>
        <Link
          href={nextHref}
          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border border-neutral-300 bg-white hover:bg-neutral-50 ${page >= totalPages ? "opacity-50 pointer-events-none" : ""}`}
          aria-disabled={page >= totalPages}
        >
          Próxima
          <ChevronRight className="size-4" aria-hidden />
        </Link>
        <form onSubmit={handlePageSizeChange} className="flex items-center gap-1.5 ml-2">
          <label className="sr-only" htmlFor="transaction-page-size">
            Itens por página
          </label>
          <Select
            className="h-8 py-0 text-xs w-28"
            id="transaction-page-size"
            name="pageSize"
            defaultValue={String(pageSize)}
            disabled={isPending}
          >
            {VALID_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} por página
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary" size="sm" loading={isPending} disabled={isPending}>
            Aplicar
          </Button>
        </form>
      </div>
    </nav>
  );
}
