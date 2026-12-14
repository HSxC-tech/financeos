import React from "react";
import Link from "next/link";
import { MoneyLeakInsight } from "@/lib/application/insights/types";
import { StatusPill } from "@/components/elements/primitives";
import { formatBRL } from "@/lib/finance/money";

export function MoneyLeakCard({ leaks }: { leaks: MoneyLeakInsight[] }) {
  if (!leaks || leaks.length === 0) return null;

  return (
    <div className="card grid gap-3" aria-labelledby="leaks-heading">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-slate-900" id="leaks-heading">Padrões de Atenção e Variação</h2>
        <StatusPill tone="warning">{leaks.length} Alerta(s)</StatusPill>
      </div>

      <div className="grid gap-3">
        {leaks.map((leak) => (
          <div key={leak.id} className="p-3 rounded-lg border border-amber-200 bg-amber-50 flex items-center justify-between">
            <div>
              <p className="font-bold text-amber-900 text-sm">{leak.title}</p>
              <p className="text-xs text-amber-800">{leak.explanation}</p>
              <span className="text-[10px] text-amber-700 font-semibold mt-1 block">
                Impacto Anual Estimado: {formatBRL((leak.annualizedCents ?? 0) / 100)}
              </span>
            </div>
            <Link href="/transactions" className="btn-secondary text-xs">Ver Lançamentos</Link>
          </div>
        ))}
      </div>
    </div>
  );
}
