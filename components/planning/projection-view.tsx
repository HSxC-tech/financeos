import type { ProjectionResult } from "@/lib/application/planning/projection-page-service";
import type { MonthlyForecast } from "@/lib/application/planning/monthly-forecast-service";
import { formatMonthLabel } from "@/lib/application/planning/projection-formatters";
import { MoneyValue } from "@/components/elements/finance";
import { ProjectionChart } from "@/components/planning/projection-chart";
import { ProjectionMonthDetail } from "@/components/planning/projection-month-detail";
import { presentProjection } from "@/lib/application/planning/projection-presentation";
import { ProjectionSimulator } from "@/components/planning/projection-simulator";

const noDataMessage = "Ainda não há dados suficientes para estimar seus gastos. Continue registrando transações ou importe seus extratos.";

function KnownMoney({ cents, known, sign = false }: { cents: number; known: boolean; sign?: boolean }) {
  return known ? <MoneyValue cents={cents} tone="auto" sign={sign} /> : <span className="text-slate-400" aria-label="Sem estimativa">—</span>;
}

function monthKnown(month: MonthlyForecast) {
  return month.sources.length > 0;
}

function MonthSummary({ month, balanceKnown }: { month: MonthlyForecast; balanceKnown: boolean }) {
  const presentation = presentProjection(month, balanceKnown);
  const known = monthKnown(month);
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-base font-semibold capitalize text-slate-950">{formatMonthLabel(month.month)}</h3>
        <span className="text-xs text-slate-500">Confiança {month.confidence === "HIGH" ? "alta" : month.confidence === "MEDIUM" ? "média" : "baixa"}</span>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div><dt className="text-xs text-slate-500">Receitas</dt><dd data-testid={`projection-mobile-income-${month.month}`} className="mt-1 font-semibold tabular-nums"><KnownMoney cents={month.income.totalCents} known={known} /></dd></div>
        <div><dt className="text-xs text-slate-500">Gastos</dt><dd data-testid={`projection-mobile-expenses-${month.month}`} className="mt-1 font-semibold tabular-nums"><KnownMoney cents={month.expenses.totalCents} known={known} /></dd></div>
        <div><dt className="text-xs text-slate-500">Resultado do mês</dt><dd data-testid={`projection-mobile-result-${month.month}`} className="mt-1 font-semibold tabular-nums"><KnownMoney cents={presentation.resultCents ?? 0} known={presentation.resultCents !== null} sign /></dd></div>
        <div><dt className="text-xs text-slate-500">Variação de caixa</dt><dd data-testid={`projection-mobile-cash-${month.month}`} className="mt-1 font-semibold tabular-nums"><KnownMoney cents={presentation.cashVariationCents ?? 0} known={presentation.cashVariationCents !== null} sign /></dd></div>
        <div><dt className="text-xs text-slate-500">Saldo projetado</dt><dd data-testid={`projection-mobile-balance-${month.month}`} className="mt-1 font-semibold tabular-nums"><KnownMoney cents={presentation.closingBalanceCents ?? 0} known={presentation.closingBalanceCents !== null} sign /></dd></div>
      </dl>
      {presentation.negativeClosingBalance && <p role="status" className="mt-3 text-sm text-red-700">Saldo projetado negativo neste mês.</p>}
      {presentation.operatingDeficit && <p role="status" className="mt-3 text-sm text-amber-800">Se o padrão atual continuar, seus gastos podem superar suas receitas neste mês.</p>}
    </>
  );
}

export function ProjectionView({ projection }: { projection: ProjectionResult }) {
  const { months, accountsCount } = projection;
  const hasData = months.some((month) => month.sources.length > 0);
  const balanceKnown = accountsCount > 0;

  return (
    <div className="grid gap-6" data-testid="projection-page">
      {!hasData && <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">{noDataMessage}</p>}

      {hasData && balanceKnown && <ProjectionChart months={months} />}

      <ProjectionSimulator projection={projection} />

      <section aria-labelledby="projection-months-title" className="grid gap-4">
        <h2 id="projection-months-title" className="text-lg font-semibold text-slate-950">Próximos 6 meses</h2>

        <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white lg:block">
          <table className="w-full table-fixed text-left" data-testid="projection-desktop-table">
            <caption className="sr-only">Receitas, gastos, resultado do mês, variação de caixa e saldo projetado para cada um dos próximos seis meses</caption>
            <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="w-44 px-4 py-3">Resumo</th>{months.map((month) => <th key={month.month} className="px-2 py-3 text-center capitalize">{formatMonthLabel(month.month)}</th>)}</tr></thead>
            <tbody>
              {(["income", "expenses", "resultCents", "cashSurplusCents", "closingBalanceCents"] as const).map((key) => (
                <tr key={key} className="border-b border-slate-100 last:border-0">
                  <th scope="row" className="px-4 py-4 text-sm font-medium text-slate-700">{key === "income" ? "Receitas" : key === "expenses" ? "Gastos" : key === "resultCents" ? "Resultado do mês" : key === "cashSurplusCents" ? "Variação de caixa" : "Saldo projetado"}</th>
                  {months.map((month) => {
                    const presentation = presentProjection(month, balanceKnown);
                    const cents = key === "income" ? month.income.totalCents : key === "expenses" ? month.expenses.totalCents : key === "resultCents" ? (presentation.resultCents ?? 0) : key === "cashSurplusCents" ? (presentation.cashVariationCents ?? 0) : (presentation.closingBalanceCents ?? 0);
                    const known = key === "closingBalanceCents" ? presentation.closingBalanceCents !== null : key === "income" || key === "expenses" ? monthKnown(month) : key === "resultCents" ? presentation.resultCents !== null : presentation.cashVariationCents !== null;
                    return <td key={month.month} data-testid={`projection-desktop-${key}-${month.month}`} className="px-2 py-4 text-center text-sm tabular-nums"><KnownMoney cents={cents} known={known} sign={key === "resultCents" || key === "cashSurplusCents" || key === "closingBalanceCents"} /></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-3 lg:hidden" data-testid="projection-mobile-cards">
          {months.map((month) => <article key={month.month} className="rounded-xl border border-slate-200 bg-white p-4"><MonthSummary month={month} balanceKnown={balanceKnown} /></article>)}
        </div>
      </section>

      <section aria-labelledby="projection-details-title" className="rounded-xl border border-slate-200 bg-white px-4">
        <h2 id="projection-details-title" className="py-4 text-lg font-semibold text-slate-950">Entenda cada mês</h2>
        {months.map((month) => <ProjectionMonthDetail key={month.month} month={month} balanceKnown={balanceKnown} />)}
      </section>
      <p className="text-xs text-slate-500">Investimentos e amortizações podem reduzir o caixa sem serem gastos operacionais. A projeção é uma estimativa e não garante saldo disponível durante o mês.</p>
    </div>
  );
}
