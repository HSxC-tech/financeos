"use client";

import { useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartTheme } from "../core/chart-theme";
import { ChartCard } from "../core/chart-card";
import { ChartEmptyState } from "../core/chart-empty-state";
import { ChartTooltip } from "../core/chart-tooltip";
import { ChartDataTable } from "../core/chart-data-table";
import { formatBRL } from "../core/chart-formatters";

export function CategorySpendingChart({ data }: { data: { name: string; total: number }[] }) {
  const [showTable, setShowTable] = useState(false);

  if (data.length === 0) {
    return (
      <ChartCard title="Gastos por categoria" description="Análise de despesas por categoria ordenada do maior para o menor valor.">
        <ChartEmptyState
          title="Sem gastos por categoria neste período."
          description="Cadastre ou importe despesas categorizadas para visualizar esta análise."
        />
      </ChartCard>
    );
  }

  const chartData = data
    .map((item) => ({
      id: item.name,
      label: item.name,
      value: item.total,
      color: chartTheme.colors.primary,
    }))
    .sort((a, b) => b.value - a.value);

  if (showTable) {
    return (
      <ChartCard title="Gastos por categoria" description="Tabela completa com os dados de gastos por categoria.">
        <ChartDataTable
          columns={[
            { key: "label", header: "Categoria", render: (row) => row.label },
            { key: "value", header: "Valor", render: (row) => formatBRL(row.value) },
          ]}
          data={chartData}
        />
        <div className="mt-4">
          <button onClick={() => setShowTable(false)} className="btn-secondary">
            Voltar para gráfico
          </button>
        </div>
      </ChartCard>
    );
  }

  return (
    <ChartCard
      title="Gastos por categoria"
      description="Análise de despesas por categoria ordenada do maior para o menor valor."
      footer={
        <button onClick={() => setShowTable(true)} className="btn-secondary">
          Ver dados
        </button>
      }
    >
      <ResponsiveContainer width="100%" height={340}>
        <BarChart data={chartData} layout="vertical" className="recharts-wrapper">
          <XAxis type="number" hide />
          <YAxis dataKey="label" type="category" width={120} fontSize={12} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
