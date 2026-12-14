import React from "react";
import { ForecastDayPoint } from "@/lib/application/planning/cash-forecast";
import { StatusPill } from "@/components/elements/primitives";
import { formatBRL } from "@/lib/finance/money";

export function CashForecastCard({
  forecast,
}: {
  forecast: ForecastDayPoint[];
}) {
  if (!forecast || forecast.length === 0) return null;

  const openingCents = forecast[0].openingBalanceCents;
  const endingCents = forecast.at(-1)?.closingBalanceCents ?? openingCents;

  const minPoint = forecast.reduce(
    (min, p) => (p.closingBalanceCents < min.closingBalanceCents ? p : min),
    forecast[0],
  );

  return (
    <div className="card grid gap-4 bg-slate-900 text-white" aria-labelledby="forecast-card-heading">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100" id="forecast-card-heading">Previsão de Saldo (90 dias)</h2>
          <p className="text-xs text-slate-400">Projeção informativa baseada em compromissos. Não altera o extrato real.</p>
        </div>
        <StatusPill tone="neutral">Projeção Sem Saldo Fictício</StatusPill>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700">
          <span className="text-xs text-slate-400 font-medium">Saldo Inicial Atual</span>
          <p className="text-xl font-black text-slate-100">{formatBRL(openingCents / 100)}</p>
        </div>
        <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700">
          <span className="text-xs text-slate-400 font-medium">Menor Saldo Projetado</span>
          <p className={`text-xl font-black ${minPoint.closingBalanceCents < 0 ? "text-red-400" : "text-emerald-400"}`}>
            {formatBRL(minPoint.closingBalanceCents / 100)}
          </p>
          <span className="text-[10px] text-slate-400">em {minPoint.date}</span>
        </div>
        <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700">
          <span className="text-xs text-slate-400 font-medium">Saldo Estimado ao Fim do Horizonte</span>
          <p className="text-xl font-black text-slate-100">{formatBRL(endingCents / 100)}</p>
        </div>
      </div>
    </div>
  );
}
