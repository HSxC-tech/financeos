"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard } from "@/components/charts/core/chart-card";
import { ChartDataTable } from "@/components/charts/core/chart-data-table";
import { ChartTooltip } from "@/components/charts/core/chart-tooltip";
import { chartTheme } from "@/components/charts/core/chart-theme";
import { formatBRL } from "@/lib/finance/money";

type BalancePoint = { label: string; value: number };

export function BalanceEvolution({
  openingBalance,
  closingBalance,
  points,
}: {
  openingBalance: number;
  closingBalance: number;
  points?: BalancePoint[];
}) {
  const [showTable, setShowTable] = useState(false);
  const data = points?.length
    ? points
    : [
        { label: "Início do período", value: openingBalance },
        { label: "Fim do período", value: closingBalance },
      ];

  if (showTable) {
    return (
      <ChartCard title="Evolução do saldo" description="Tabela completa do saldo ao fim de cada dia do período.">
        <ChartDataTable
          data={data}
          caption="Evolução do saldo"
          columns={[
            { key: "label", header: "Data", render: (row) => row.label },
            { key: "value", header: "Saldo", render: (row) => formatBRL(row.value) },
          ]}
        />
        <button className="btn-secondary mt-4" onClick={() => setShowTable(false)}>
          Voltar para evolução
        </button>
      </ChartCard>
    );
  }

  return (
    <ChartCard
      title="Evolução do saldo"
      description="Saldo acumulado ao fim de cada dia do período."
      footer={
        <button className="btn-secondary" onClick={() => setShowTable(true)}>
          Abrir tabela de saldos
        </button>
      }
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
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
