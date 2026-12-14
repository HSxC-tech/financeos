import { StatCard } from "@/components/elements/finance";
import type { AnalyticsTotals } from "@/lib/analytics/types";

export function ExecutiveMetrics({ totals, comparison }: { totals: AnalyticsTotals; comparison?: AnalyticsTotals }) {
  const items = [
    { label: "Entradas", value: totals.income, previous: comparison?.income, tone: "plain" as const },
    { label: "Gastos reais", value: totals.expenses, previous: comparison?.expenses, tone: "plain" as const },
    { label: "Fluxo de caixa", value: totals.net, previous: comparison?.net, tone: "auto" as const },
    { label: "Saldo final", value: totals.closingBalance, previous: comparison?.closingBalance, tone: "plain" as const },
  ];

  return (
    <section aria-label="Métricas executivas" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(({ label, value, previous, tone }) => {
        const cents = Math.round(value * 100);
        const delta = previous !== undefined && previous !== 0 ? ((value - previous) / Math.abs(previous)) * 100 : undefined;
        return (
          <StatCard key={label} label={label} cents={cents} delta={delta} tone={tone} />
        );
      })}
    </section>
  );
}
