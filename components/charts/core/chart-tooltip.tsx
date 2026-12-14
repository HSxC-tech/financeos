import { ChartMoneyDatum } from "./chart-types";
import { formatBRL } from "./chart-formatters";

interface ChartTooltipProps {
  active?: boolean;
  payload?: ChartMoneyDatum[];
}

export function ChartTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const { label, value } = payload[0];

  return (
    <div className="rounded border border-slate-200 bg-white p-3 shadow-lg">
      <p className="text-sm font-semibold text-slate-800">{label}</p>
      <p className="text-sm font-bold text-slate-900">{formatBRL(value)}</p>
    </div>
  );
}
