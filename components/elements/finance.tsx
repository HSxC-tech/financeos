import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn, CategoryDot } from "./primitives";

/* -------------------------------- MoneyValue ------------------------------- */
/* Valores em centavos (representação canônica). Alinhamento tabular. */

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
});

export function formatBRL(cents: number): string {
  return brl.format(Math.abs(cents) / 100);
}

type MoneyValueProps = {
  cents: number;
  /** "auto" colore pelo sinal; "plain" mantém neutro */
  tone?: "auto" | "plain";
  /** Mostra "+"/"−" explícito antes do valor */
  sign?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const moneySizes = { sm: "text-[13px]", md: "text-sm", lg: "text-base" };

export function MoneyValue({
  cents,
  tone = "auto",
  sign = false,
  size = "md",
  className,
}: MoneyValueProps) {
  const negative = cents < 0;
  const color =
    tone === "plain"
      ? "text-neutral-900"
      : negative
        ? "text-red-600"
        : cents > 0
          ? "text-emerald-600"
          : "text-neutral-500";
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap text-right font-medium tabular-nums tracking-tight",
        moneySizes[size],
        color,
        className,
      )}
    >
      {sign && (negative ? "− " : cents > 0 ? "+ " : "")}
      {formatBRL(cents)}
    </span>
  );
}

/* -------------------------------- DeltaBadge ------------------------------- */

export function DeltaBadge({ percent }: { percent: number }) {
  const up = percent >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-0.5 text-xs font-medium tabular-nums",
        up ? "text-emerald-600" : "text-red-600",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {up ? "+" : "−"}
      {Math.abs(percent).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
    </span>
  );
}

/* --------------------------------- StatCard -------------------------------- */
/* Compacto: rótulo em maiúsculas pequenas, valor grande tabular, delta. */

export function StatCard({
  label,
  cents,
  delta,
  tone = "plain",
}: {
  label: string;
  cents: number;
  delta?: number;
  tone?: "plain" | "auto";
}) {
  return (
    <div className="grid gap-1 rounded-lg border border-neutral-200 bg-white px-4 py-3">
      <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
        {label}
      </span>
      <div className="flex items-baseline justify-between gap-3">
        <MoneyValue cents={cents} tone={tone} size="lg" className="text-[22px] font-semibold" />
        {delta !== undefined && <DeltaBadge percent={delta} />}
      </div>
    </div>
  );
}

/* ------------------------------- CategoryBadge ------------------------------ */

export function CategoryBadge({ name, color }: { name: string; color: string }) {
  return (
    <span className="inline-flex w-fit items-center gap-1.5 rounded-md bg-neutral-100 py-0.5 pl-1.5 pr-2 text-xs font-medium text-neutral-700">
      <CategoryDot color={color} />
      {name}
    </span>
  );
}

/* ------------------------------ SectionHeader ------------------------------ */
/* Cabeçalho de seção do catálogo. */

export function SectionHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 pb-3">
      <div className="grid gap-1">
        <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
        {description && <p className="max-w-2xl text-[13px] text-neutral-500">{description}</p>}
      </div>
      {children}
    </div>
  );
}

/* --------------------------------- Specimen -------------------------------- */
/* Célula do catálogo: rótulo pequeno + amostra. */

export function Specimen({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-2">
      <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
