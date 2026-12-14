import { formatBRL } from "@/lib/finance/money";
import Link from "next/link";
import { ChartCard } from "@/components/elements/data";
import { Button } from "@/components/elements/primitives";

type Budget = { id: string; category: { name: string }; progress: { actual: number; planned: number; utilization: number } };

export function BudgetRiskSummary({ budgets }: { budgets: Budget[] }) {
  const risks = budgets.filter((budget) => budget.progress.utilization >= 0.8).slice(0, 5);

  return (
    <ChartCard title="Orçamentos em risco" question="Categorias que atingiram mais de 80% do limite planejado">
      {risks.length ? (
        <ul className="grid gap-2 text-sm">
          {risks.map((budget) => (
            <li className="flex items-center justify-between gap-3 border-b border-neutral-100 py-1.5" key={budget.id}>
              <span className="font-medium text-neutral-800">{budget.category.name}</span>
              <span className="font-medium tabular-nums text-neutral-900">
                {formatBRL(budget.progress.actual)}{" "}
                <span className="text-xs text-neutral-400">de {formatBRL(budget.progress.planned)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-neutral-500">Nenhum orçamento atingiu 80% do limite neste mês.</p>
      )}
      <div className="pt-2">
        <Link href="/budgets">
          <Button variant="secondary" size="sm">
            Ver orçamentos
          </Button>
        </Link>
      </div>
    </ChartCard>
  );
}
