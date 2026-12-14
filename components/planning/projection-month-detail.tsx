"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { type MonthlyForecast, type ForecastBreakdownItem } from "@/lib/application/planning/monthly-forecast-service";
import { MoneyValue } from "@/components/elements/finance";
import { formatConfidenceLabel, formatForecastSourceLabel, formatMonthLabel } from "@/lib/application/planning/projection-formatters";
import { StatusPill } from "@/components/elements/primitives";
import { cn } from "@/components/elements/primitives";
import { presentProjection } from "@/lib/application/planning/projection-presentation";

type SourceGroup = "realized" | "confirmed" | "estimated";

const SOURCE_GROUP_LABEL: Record<SourceGroup, string> = {
  realized: "Realizado",
  confirmed: "Confirmado",
  estimated: "Estimado",
};

function classifySource(item: ForecastBreakdownItem): SourceGroup {
  if (item.source === "REALIZED") return "realized";
  if (item.estimated) return "estimated";
  return "confirmed";
}

function directionLabel(direction: string): string {
  if (direction === "IN") return "Entrada";
  if (direction === "OUT") return "Saída";
  return "Neutro";
}

function groupSources(items: ForecastBreakdownItem[]): Record<SourceGroup, ForecastBreakdownItem[]> {
  const groups: Record<SourceGroup, ForecastBreakdownItem[]> = { realized: [], confirmed: [], estimated: [] };
  for (const item of items) {
    groups[classifySource(item)].push(item);
  }
  return groups;
}

export function ProjectionMonthDetail({ month, balanceKnown }: { month: MonthlyForecast; balanceKnown: boolean }) {
  const [expanded, setExpanded] = useState(false);

  const groups = groupSources(month.sources);
  const hasItems = month.sources.length > 0;
  const presentation = presentProjection(month, balanceKnown);

  const toggleId = `projection-month-toggle-${month.month}`;
  const contentId = `projection-month-content-${month.month}`;

  return (
    <div className="border-b border-neutral-200 last:border-0">
      <div className="flex items-center justify-between py-3" data-testid={`month-header-${month.month}`}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            id={toggleId}
            aria-expanded={expanded}
            aria-controls={contentId}
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950"
          >
            <span aria-hidden="true">{expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}</span>
            <span className="font-semibold text-slate-900" data-testid={`month-label-${month.month}`}>{formatMonthLabel(month.month)}</span>
          </button>
          {month.confidence && (
            <StatusPill tone={month.confidence === "HIGH" ? "positive" : month.confidence === "MEDIUM" ? "warning" : "neutral"}>
              Confiança: {formatConfidenceLabel(month.confidence)}
            </StatusPill>
          )}
        </div>
        <div className="text-right" data-testid={`month-closing-${month.month}`}>
          {presentation.closingBalanceCents === null ? <span className="text-slate-400">—</span> : <MoneyValue cents={presentation.closingBalanceCents} tone="auto" sign />}
        </div>
      </div>

      <div
        id={contentId}
        role="region"
        aria-labelledby={toggleId}
        aria-hidden={!expanded}
        hidden={!expanded}
        className={cn(
          "overflow-hidden transition-all duration-200",
          expanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0",
        )}
      >
        {!hasItems && (
          <p className="text-sm text-slate-500 py-3" data-testid={`month-empty-${month.month}`}>
            Ainda não há dados suficientes para estimar seus gastos. Continue registrando transações ou importe seus extratos.
          </p>
        )}

        <dl className="grid grid-cols-1 gap-2 border-y border-slate-100 py-3 text-sm sm:grid-cols-3">
          <div><dt className="text-slate-500">Resultado do mês</dt><dd className="font-semibold">{presentation.resultCents === null ? "—" : <MoneyValue cents={presentation.resultCents} tone="auto" sign />}</dd></div>
          <div><dt className="text-slate-500">Variação de caixa</dt><dd className="font-semibold">{presentation.cashVariationCents === null ? "—" : <MoneyValue cents={presentation.cashVariationCents} tone="auto" sign />}</dd></div>
          <div><dt className="text-slate-500">Saldo projetado</dt><dd className="font-semibold">{presentation.closingBalanceCents === null ? "—" : <MoneyValue cents={presentation.closingBalanceCents} tone="auto" sign />}</dd></div>
        </dl>

        {hasItems &&
          (["realized", "confirmed", "estimated"] as const).map((groupKey) => {
            const groupItems = groups[groupKey];
            if (groupItems.length === 0) return null;
            return (
              <div key={groupKey} className="py-2" data-testid={`month-group-${month.month}-${groupKey}`}>
                <h4 className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-1">{SOURCE_GROUP_LABEL[groupKey]}</h4>
                <div className="space-y-1">
                  {groupItems.map((item) => (
                    <ProjectionSourceItem key={item.id} item={item} />
                  ))}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

function ProjectionSourceItem({ item }: { item: ForecastBreakdownItem }) {
  const isEstimated = item.estimated;
  return (
    <div className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-slate-50">
      <div className="flex-1 min-w-0">
        <span className="text-sm text-slate-900">{item.label}</span>
        <span className="mx-2 text-slate-300">·</span>
        <span className="text-xs text-slate-500" data-testid={`source-label-${item.id}`}>
          {formatForecastSourceLabel(item.source)}
        </span>
        <span className="mx-2 text-slate-300">·</span>
        <span className="text-xs text-slate-500" data-testid={`direction-label-${item.id}`}>
          {directionLabel(item.direction)}
        </span>
        {isEstimated && (
          <span className="ml-2 inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800" data-testid="estimated-badge">
            Estimado
          </span>
        )}
      </div>
      <div className="shrink-0 text-right" data-testid={`item-value-${item.id}`}>
        <span aria-label={isEstimated ? "Valor estimado" : undefined}>{isEstimated ? "~ " : ""}</span>
        <MoneyValue cents={item.amountCents} tone="plain" sign={item.direction === "IN"} />
      </div>
    </div>
  );
}
