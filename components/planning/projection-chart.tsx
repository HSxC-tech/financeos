"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { ChartCard } from "@/components/charts/core/chart-card";
import { ChartTooltip } from "@/components/charts/core/chart-tooltip";
import { chartTheme } from "@/components/charts/core/chart-theme";
import type { MonthlyForecast } from "@/lib/application/planning/monthly-forecast-service";
import { formatMonthLabel } from "@/lib/application/planning/projection-formatters";

type BalancePoint = { label: string; value: number };

export function ProjectionChart({ months }: { months: MonthlyForecast[] }) {
  if (!months || months.length === 0) return null;

  const data: BalancePoint[] = months.map((m) => ({
    label: formatMonthLabel(m.month),
    value: m.closingBalanceCents / 100,
  }));

  return (
    <ChartCard
      title="Evolução do saldo projetado"
      description="Saldo projetado ao final de cada um dos próximos 6 meses."
    >
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
          <CartesianGrid stroke={chartTheme.colors.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" minTickGap={28} tick={{ fontSize: 12 }} />
          <YAxis hide domain={["auto", "auto"]} />
          <Tooltip content={<ChartTooltip />} />
          <Line
            type="monotone"
            dataKey="value"
            stroke={chartTheme.colors.primary}
            strokeWidth={2}
            dot={{ r: 4, fill: chartTheme.colors.primary }}
            activeDot={{ r: 6 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
