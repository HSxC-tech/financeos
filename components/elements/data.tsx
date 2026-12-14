"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, MoreHorizontal, Search } from "lucide-react";
import { cn, CategoryDot, Input, IconButton } from "./primitives";
import { MoneyValue, formatBRL } from "./finance";

/* ------------------------------ PeriodSelector ------------------------------ */

export const PERIOD_OPTIONS = [
  "7 dias",
  "30 dias",
  "3 meses",
  "6 meses",
  "1 ano",
  "Personalizado",
] as const;

export function PeriodSelector({ initial = "30 dias" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <div className="relative w-fit">
      <select
        aria-label="Período"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-9 cursor-pointer appearance-none rounded-md border border-neutral-300 bg-white pl-3 pr-8 text-sm font-medium text-neutral-900 focus:border-neutral-900 focus:outline-none"
      >
        {PERIOD_OPTIONS.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
      />
    </div>
  );
}

/* --------------------------------- FilterBar -------------------------------- */

export function FilterBar({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterSelect label="Este mês" options={["Este mês", "Mês passado", "Últimos 90 dias"]} />
      <FilterSelect label="Todas as contas" options={["Todas as contas", "Inter", "Nubank"]} />
      <FilterSelect label="Categoria" options={["Categoria", "Mercado", "Transporte"]} />
      {children}
      <div className="relative ml-auto">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-neutral-400"
        />
        <Input placeholder="Buscar" className="w-48 pl-8" />
      </div>
    </div>
  );
}

function FilterSelect({ label, options }: { label: string; options: string[] }) {
  const [value, setValue] = useState(label);
  return (
    <div className="relative w-fit">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-9 cursor-pointer appearance-none rounded-md border border-neutral-300 bg-white pl-3 pr-8 text-[13px] font-medium text-neutral-700 focus:border-neutral-900 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-neutral-400"
      />
    </div>
  );
}

/* ------------------------------ TransactionList ----------------------------- */
/* Linha densa com dois estados: colapsada e editor inline ao clicar. */

export type MockTransaction = {
  id: string;
  name: string;
  description?: string;
  category: string;
  color: string;
  cents: number;
};

export function TransactionGroup({
  day,
  items,
}: {
  day: string;
  items: MockTransaction[];
}) {
  return (
    <section className="grid gap-1">
      <h3 className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
        {day}
      </h3>
      <div className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-white">
        {items.map((t) => (
          <TransactionRow key={t.id} tx={t} />
        ))}
      </div>
    </section>
  );
}

function TransactionRow({ tx }: { tx: MockTransaction }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="grid w-full cursor-pointer grid-cols-[1fr_auto_auto] items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-neutral-50"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <CategoryDot color={tx.color} />
          <span className="truncate text-sm font-medium text-neutral-900">{tx.name}</span>
        </span>
        <span className="hidden text-[13px] text-neutral-500 sm:block">{tx.category}</span>
        <MoneyValue cents={tx.cents} sign className="w-28" />
      </button>
      {open && (
        <div className="grid gap-3 border-t border-neutral-100 bg-neutral-50/60 px-3 py-3 sm:grid-cols-3">
          <InlineField label="Nome" value={tx.name} />
          <InlineField label="Categoria" value={tx.category} />
          <InlineField label="Valor" value={formatBRL(Math.abs(tx.cents))} />
          <InlineField label="Descrição" value={tx.description ?? "—"} />
          <InlineField label="Conta" value="Inter" />
          <InlineField label="Data" value="12/08/2026" />
        </div>
      )}
    </div>
  );
}

function InlineField({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-0.5">
      <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
        {label}
      </span>
      <span className="text-[13px] text-neutral-900">{value}</span>
    </div>
  );
}

/* ------------------------------ DistributionBar ----------------------------- */
/* Barras com valor — não pizza. */

export type DistributionItem = { name: string; color: string; cents: number };

export function DistributionList({ items }: { items: DistributionItem[] }) {
  const max = Math.max(...items.map((i) => i.cents), 1);
  return (
    <div className="grid gap-2">
      {items.map((i) => (
        <div key={i.name} className="grid grid-cols-[120px_1fr_auto] items-center gap-3">
          <span className="flex items-center gap-1.5 truncate text-[13px] text-neutral-700">
            <CategoryDot color={i.color} />
            {i.name}
          </span>
          <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
            <div
              className="h-full rounded-full"
              style={{ width: `${(i.cents / max) * 100}%`, backgroundColor: i.color }}
            />
          </div>
          <MoneyValue cents={i.cents} tone="plain" className="w-24 text-neutral-600" />
        </div>
      ))}
    </div>
  );
}

/* -------------------------------- CategoryRow ------------------------------- */

export function CategoryRow({
  name,
  color,
  count,
  cents,
}: {
  name: string;
  color: string;
  count: number;
  cents: number;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 px-3 py-2.5 transition-colors duration-150 hover:bg-neutral-50">
      <span className="flex min-w-0 items-center gap-2.5">
        <CategoryDot color={color} />
        <span className="truncate text-sm font-medium text-neutral-900">{name}</span>
      </span>
      <span className="text-[13px] tabular-nums text-neutral-500">{count} transações</span>
      <MoneyValue cents={cents} tone="plain" className="w-28" />
      <IconButton label="Mais opções">
        <MoreHorizontal className="size-4" />
      </IconButton>
    </div>
  );
}

/* -------------------------------- Pagination -------------------------------- */

export function Pagination({ page = 2, total = 9 }: { page?: number; total?: number }) {
  const [current, setCurrent] = useState(page);
  return (
    <nav aria-label="Paginação" className="flex items-center gap-1">
      <IconButton label="Página anterior" onClick={() => setCurrent((p) => Math.max(1, p - 1))}>
        <ChevronLeft className="size-4" />
      </IconButton>
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          onClick={() => setCurrent(n)}
          aria-current={n === current ? "page" : undefined}
          className={cn(
            "size-8 cursor-pointer rounded-md text-[13px] font-medium tabular-nums transition-colors duration-150",
            n === current
              ? "bg-neutral-900 text-white"
              : "text-neutral-600 hover:bg-neutral-100",
          )}
        >
          {n}
        </button>
      ))}
      <IconButton label="Próxima página" onClick={() => setCurrent((p) => Math.min(total, p + 1))}>
        <ChevronRight className="size-4" />
      </IconButton>
    </nav>
  );
}

/* --------------------------------- ChartCard -------------------------------- */

export function ChartCard({
  title,
  question,
  children,
}: {
  title: string;
  question?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-3 rounded-lg border border-neutral-200 bg-white p-4">
      <div className="grid gap-0.5">
        <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
        {question && <p className="text-xs text-neutral-500">{question}</p>}
      </div>
      {children}
    </div>
  );
}
