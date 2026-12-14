import { ChartCard } from "@/components/charts/core/chart-card";
import { ChartDataTable } from "@/components/charts/core/chart-data-table";
import type { AccountAnalyticsSeries } from "@/lib/analytics/types";
import { formatBRL } from "@/lib/finance/money";

export function AccountComparisonChart({ accounts }: { accounts: AccountAnalyticsSeries[] }) {
  return <ChartCard title="Comparação entre contas" description="Saldo, entradas e gastos no mesmo período. Transferências aparecem separadas."><ChartDataTable data={accounts} caption="G07 - comparação entre contas no mesmo período" columns={[
    { key: "accountName", header: "Conta", render: (row) => row.accountName },
    { key: "openingBalance", header: "Abertura", render: (row) => formatBRL(row.openingBalance) },
    { key: "closingBalance", header: "Fechamento", render: (row) => formatBRL(row.closingBalance) },
    { key: "income", header: "Entradas", render: (row) => formatBRL(row.income) },
    { key: "expenses", header: "Gastos", render: (row) => formatBRL(row.expenses) },
    { key: "transfersOut", header: "Transferências enviadas", render: (row) => formatBRL(row.transfersOut) },
    { key: "transfersIn", header: "Transferências recebidas", render: (row) => formatBRL(row.transfersIn) },
  ]} /></ChartCard>;
}
