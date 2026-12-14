import Link from "next/link";
import { MoneyValue } from "@/components/elements/finance";
import { loadProjectionData } from "@/lib/application/planning/projection-page-service";
import { formatMonthLabel } from "@/lib/application/planning/projection-formatters";
import type { MonthlyForecast } from "@/lib/application/planning/monthly-forecast-service";
import { presentProjection } from "@/lib/application/planning/projection-presentation";

function SummaryContent({ months, balanceKnown }: { months: MonthlyForecast[]; balanceKnown: boolean }) {
  const nextMonths = months.slice(1, 4);
  const knownMonths = nextMonths.filter((month) => month.sources.length > 0);

  if (knownMonths.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="projection-summary-title" data-testid="projection-summary">
        <h2 id="projection-summary-title" className="text-base font-semibold text-slate-950">Próximos meses</h2>
        <p className="mt-2 text-sm text-slate-600">Ainda não há dados suficientes para mostrar uma estimativa.</p>
        <Link className="mt-3 inline-flex text-sm font-semibold text-blue-700 underline" href="/projection">Ver projeção de 6 meses</Link>
      </section>
    );
  }

  const presentations = nextMonths.map((month) => ({ month, values: presentProjection(month, balanceKnown) }));
  const knownBalances = presentations.filter(({ values }) => values.closingBalanceCents !== null);
  const criticalMonth = [...knownBalances].sort((a, b) => a.values.closingBalanceCents! - b.values.closingBalanceCents! || a.month.month.localeCompare(b.month.month))[0];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="projection-summary-title" data-testid="projection-summary">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="projection-summary-title" className="text-base font-semibold text-slate-950">Próximos meses</h2>
          <p className="mt-1 text-sm text-slate-600">Resultado do mês, variação de caixa e saldo projetado.</p>
        </div>
        <Link className="text-sm font-semibold text-blue-700 underline underline-offset-2" href="/projection">Ver projeção de 6 meses</Link>
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-3" aria-label="Resumo financeiro dos próximos meses">
        {presentations.map(({ month, values }) => (
          <li key={month.month} data-testid="projection-summary-month" className={`rounded-lg px-3 py-2 text-sm ${criticalMonth?.month.month === month.month ? "bg-slate-100" : "bg-slate-50"}`}>
            <span className="mb-2 block capitalize font-medium text-slate-700">{formatMonthLabel(month.month)}</span>
            <dl className="grid grid-cols-1 gap-1">
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Resultado do mês</dt><dd data-testid={`projection-summary-result-${month.month}`}>{values.resultCents === null ? "—" : <MoneyValue cents={values.resultCents} sign tone="auto" />}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Variação de caixa</dt><dd data-testid={`projection-summary-cash-${month.month}`}>{values.cashVariationCents === null ? "—" : <MoneyValue cents={values.cashVariationCents} sign tone="auto" />}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-slate-500">Saldo projetado</dt><dd data-testid={`projection-summary-balance-${month.month}`}>{values.closingBalanceCents === null ? "—" : <MoneyValue cents={values.closingBalanceCents} sign tone="auto" />}</dd></div>
            </dl>
          </li>
        ))}
      </ul>

      {criticalMonth && <p className="mt-3 text-sm font-medium text-slate-800" data-testid="projection-summary-critical-month">Menor saldo projetado: <span className="capitalize">{formatMonthLabel(criticalMonth.month.month)}</span> · <MoneyValue cents={criticalMonth.values.closingBalanceCents!} sign tone="auto" /></p>}
      {presentations.filter(({ values }) => values.negativeClosingBalance).map(({ month }) => <p key={`balance-${month.month}`} className="mt-2 text-sm text-red-700" role="status">Saldo projetado negativo neste mês: {formatMonthLabel(month.month)}.</p>)}
      {presentations.filter(({ values }) => values.operatingDeficit).map(({ month }) => <p key={`result-${month.month}`} className="mt-2 text-sm text-amber-800" role="status">Se o padrão atual continuar, seus gastos podem superar suas receitas em {formatMonthLabel(month.month)}.</p>)}
      {presentations.some(({ values }) => values.cashVariationCents !== null && values.cashVariationCents < 0) && <p className="mt-2 text-sm text-slate-600">Uma variação negativa reduz o caixa; sozinha, não indica falta de dinheiro.</p>}
      <p className="mt-2 text-xs text-slate-500">Investimentos e amortizações podem reduzir caixa sem serem gastos operacionais. A projeção não garante saldo disponível durante o mês.</p>
    </section>
  );
}

export async function ProjectionSummary({ userId, accountIds }: { userId: string; accountIds: string[] }) {
  try {
    const projection = await loadProjectionData({ userId, accountIds });
    return <SummaryContent months={projection.months} balanceKnown={accountIds.length > 0} />;
  } catch {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="projection-summary-title" data-testid="projection-summary-error">
        <h2 id="projection-summary-title" className="text-base font-semibold text-slate-950">Próximos meses</h2>
        <p className="mt-2 text-sm text-slate-600">Não foi possível carregar a projeção agora.</p>
        <Link className="mt-3 inline-flex text-sm font-semibold text-blue-700 underline" href="/projection">Abrir projeção</Link>
      </section>
    );
  }
}
