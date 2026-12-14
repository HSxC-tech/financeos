import { ChartCard } from "@/components/charts/core/chart-card";
import { ChartDataTable } from "@/components/charts/core/chart-data-table";
import { ChartEmptyState } from "@/components/charts/core/chart-empty-state";
import { formatBRL } from "@/lib/finance/money";
import Link from "next/link";

export function CashFlowChart({ labels, income, expenses, drillDownHref }: { labels: string[]; income: number[]; expenses: number[]; drillDownHref: string }) {
  const data = labels.map((label, i) => ({ label, income: income[i] || 0, expenses: expenses[i] || 0 }));
  const hasData = data.some((row) => row.income !== 0 || row.expenses !== 0);
  return <ChartCard title="Fluxo de caixa" description="Entradas e gastos reais no período." footer={<Link className="btn-secondary inline-flex" href={drillDownHref}>Ver transações do período</Link>}>{hasData ? <ChartDataTable data={data} caption="Fluxo de caixa por período" columns={[{ key: "label", header: "Período", render: (row) => row.label }, { key: "income", header: "Entradas", render: (row) => formatBRL(row.income) }, { key: "expenses", header: "Gastos", render: (row) => formatBRL(row.expenses) }]} /> : <ChartEmptyState title="Sem fluxo de caixa no período" description="Cadastre ou importe movimentações confirmadas para acompanhar entradas e gastos reais." />}</ChartCard>;
}
