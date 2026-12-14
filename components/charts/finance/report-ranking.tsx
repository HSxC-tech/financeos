import Link from "next/link";
import { ChartCard } from "@/components/charts/core/chart-card";
import { ChartDataTable } from "@/components/charts/core/chart-data-table";
import { ChartEmptyState } from "@/components/charts/core/chart-empty-state";
import { ReportRankingRow } from "@/lib/analytics/types";
import { formatBRL } from "@/lib/finance/money";

export function ReportRanking({ title, rows, drillDownHref }: { title: string; rows: ReportRankingRow[]; drillDownHref: (row: ReportRankingRow) => string }) {
  if (!rows.length) {
    return <ChartCard title={title} description="Valores calculados no período e nas contas selecionadas."><ChartEmptyState title="Sem dados para estes filtros" description="Ajuste o período, as contas ou o status para ver esta análise." /></ChartCard>;
  }

  return <ChartCard title={title} description="Valores calculados no período e nas contas selecionadas."><ChartDataTable data={rows} caption={title} columns={[
    { key: "label", header: "Item", render: row => row.label },
    { key: "value", header: "Valor", render: row => formatBRL(row.value) },
    { key: "transactionCount", header: "Transações", render: row => row.transactionCount },
    { key: "transactionIds", header: "Origem", render: row => <Link className="font-bold text-blue-700 underline" href={drillDownHref(row)}>Ver {row.transactionCount} transação(ões)</Link> },
  ]} /></ChartCard>;
}
