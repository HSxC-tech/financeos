"use client";

import { useMemo, useState, useTransition } from "react";
import type { ProjectionResult } from "@/lib/application/planning/projection-page-service";
import { simulateProjectionPurchase } from "@/app/(app)/projection/actions";
import { MoneyValue } from "@/components/elements/finance";
import { formatMonthLabel } from "@/lib/application/planning/projection-formatters";

type Scenarios = Awaited<ReturnType<typeof simulateProjectionPurchase>>;

export function ProjectionSimulator({ projection }: { projection: ProjectionResult }) {
  const { months, accountsCount, lowBalanceMonths, highBalanceMonths, rangeUnavailable, rangeUnavailableMessage, purchaseSnapshot } = projection;
  const [simulation, setSimulation] = useState<Scenarios | null>(null);
  const [totalAmount, setTotalAmount] = useState("");
  const [installments, setInstallments] = useState("1");
  const [firstMonth, setFirstMonth] = useState(months[0]?.month ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const firstNegativeMonth = useMemo(
    () => simulation?.simulatedMonths.find((month) => month.closingBalanceCents < 0)?.month,
    [simulation],
  );

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        const result = await simulateProjectionPurchase(purchaseSnapshot, { totalAmount, installments: Number(installments), firstMonth });
        setSimulation(result);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Não foi possível simular esta compra.");
      }
    });
  }

  function clear() {
    setError("");
    startTransition(async () => {
      try {
        setSimulation(null);
        setTotalAmount("");
        setInstallments("1");
      } catch {
        setSimulation(null);
      }
    });
  }

  return (
    <div className="grid gap-5">
      <section aria-labelledby="projection-range-title" className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 id="projection-range-title" className="text-lg font-semibold text-slate-950">Faixa de saldo projetado</h2>
        {accountsCount === 0 ? (
          <p role="status" className="mt-3 text-sm text-slate-600">Saldo projetado indisponível sem uma conta ativa. Adicione ou ative uma conta para ver os valores.</p>
        ) : rangeUnavailable ? (
          <p role="status" className="mt-3 text-sm text-slate-600">{rangeUnavailableMessage}</p>
        ) : (
          <>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {months.map((month, index) => (
                <div key={month.month} className="rounded-lg bg-slate-50 p-3 text-sm">
                  <h3 className="font-medium capitalize">{formatMonthLabel(month.month)}</h3>
                  <p data-testid={`projection-range-min-${month.month}`} className="mt-1 text-slate-600">Mínimo: {simulation?.simulatedLowBalanceMonths?.[index] ? <MoneyValue cents={simulation.simulatedLowBalanceMonths[index].closingBalanceCents} tone="auto" sign /> : lowBalanceMonths[index] ? <MoneyValue cents={lowBalanceMonths[index].closingBalanceCents} tone="auto" sign /> : <span aria-label="Indisponível">—</span>}</p>
                  <p data-testid={`projection-range-base-${month.month}`} className="text-slate-600">Previsão-base: <MoneyValue cents={simulation?.simulatedMonths[index]?.closingBalanceCents ?? month.closingBalanceCents} tone="auto" sign /></p>
                  <p data-testid={`projection-range-max-${month.month}`} className="text-slate-600">Máximo: {simulation?.simulatedHighBalanceMonths?.[index] ? <MoneyValue cents={simulation.simulatedHighBalanceMonths[index].closingBalanceCents} tone="auto" sign /> : highBalanceMonths[index] ? <MoneyValue cents={highBalanceMonths[index].closingBalanceCents} tone="auto" sign /> : <span aria-label="Indisponível">—</span>}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">Faixa baseada nos gastos registrados. O resultado real pode ficar fora dela.</p>
          </>
        )}
      </section>

      <section aria-labelledby="purchase-simulation-title" className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 id="purchase-simulation-title" className="text-lg font-semibold text-slate-950">Simular uma compra</h2>
        <p className="mt-1 text-sm text-slate-600">Inclua juros e taxas no valor total. Saldo positivo não garante capacidade de pagamento.</p>
        {accountsCount === 0 && <p role="status" className="mt-3 text-sm text-slate-600">A simulação de saldo precisa de pelo menos uma conta ativa.</p>}
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-sm font-medium">Valor total (R$)
            <input aria-label="Valor total da compra" disabled={accountsCount === 0} required min="0.01" step="0.01" type="number" inputMode="decimal" value={totalAmount} onChange={(event) => setTotalAmount(event.target.value)} className="rounded-md border border-slate-300 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm font-medium">Quantidade de parcelas
            <input aria-label="Quantidade de parcelas" disabled={accountsCount === 0} required min="1" max="60" step="1" type="number" value={installments} onChange={(event) => setInstallments(event.target.value)} className="rounded-md border border-slate-300 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm font-medium">Mês da primeira parcela
            <select aria-label="Mês da primeira parcela" disabled={accountsCount === 0} value={firstMonth} onChange={(event) => setFirstMonth(event.target.value)} className="rounded-md border border-slate-300 px-3 py-2">
              {months.map((month) => <option key={month.month} value={month.month}>{formatMonthLabel(month.month)}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <button disabled={pending || accountsCount === 0} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Calculando…" : "Simular compra"}</button>
            {simulation && <button type="button" disabled={pending} onClick={clear} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold">Limpar simulação</button>}
          </div>
        </form>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        {simulation && <div className="mt-5" aria-live="polite">
          <h3 className="font-semibold">Saldo antes e depois</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {months.map((month, index) => {
              const after = simulation.simulatedMonths[index];
              const before = month.closingBalanceCents;
              return <article key={month.month} className="rounded-lg bg-slate-50 p-3 text-sm" data-testid={`purchase-comparison-${month.month}`}>
                <h4 className="font-medium capitalize">{formatMonthLabel(month.month)}</h4>
                <p>Saldo antes: <MoneyValue cents={before} tone="auto" sign /></p>
                <p>Saldo depois: <MoneyValue cents={after.closingBalanceCents} tone="auto" sign /></p>
                <p>Redução: <MoneyValue cents={before - after.closingBalanceCents} tone="auto" /></p>
              </article>;
            })}
          </div>
          {firstNegativeMonth && <p role="status" className="mt-3 text-sm font-medium text-red-700">Primeiro mês com saldo projetado negativo: {formatMonthLabel(firstNegativeMonth)}.</p>}
          {!firstNegativeMonth && <p className="mt-3 text-sm text-slate-600">Nenhum saldo projetado negativo nos seis meses exibidos. Isso não garante capacidade de pagamento.</p>}
          {simulation.outOfHorizon && <p role="status" className="mt-3 text-sm text-amber-800">{simulation.outOfHorizon.count} parcelas, no total de <MoneyValue cents={simulation.outOfHorizon.totalCents} tone="auto" />, ficam fora dos seis meses. O compromisso não está totalmente coberto por esta projeção.</p>}
        </div>}
      </section>
    </div>
  );
}
