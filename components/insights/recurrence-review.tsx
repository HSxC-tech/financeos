import React from "react";
import { formatBRL } from "@/lib/finance/money";

type RecurrencePatternDTO = {
  id: string;
  cadence: "WEEKLY" | "MONTHLY";
  medianAmount: number;
  confidence: number;
  evidenceTransactionIds: string[];
  merchantName?: string;
};

export function RecurrenceReview({ patterns }: { patterns: RecurrencePatternDTO[] }) {
  if (!patterns || patterns.length === 0) return null;

  return (
    <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-5" aria-labelledby="recurrence-heading">
      <h2 className="text-lg font-bold text-blue-900" id="recurrence-heading">Recorrências Detectadas</h2>
      <p className="text-sm text-blue-700">Identificamos padrões recorrentes com base no seu histórico.</p>

      <div className="mt-4 grid gap-4">
        {patterns.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-white p-4 shadow-sm">
            <div>
              <strong className="text-sm font-semibold text-slate-900">{item.merchantName || "Assinatura / Despesa"}</strong>
              <p className="text-xs text-slate-500">
                Frequência: {item.cadence === "MONTHLY" ? "Mensal" : "Semanal"} · Valor típico: {formatBRL(item.medianAmount)} · {item.evidenceTransactionIds.length} ocorrências de evidência
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary text-xs">Confirmar</button>
              <button type="button" className="btn btn-secondary text-xs">Não é recorrente</button>
              <button type="button" className="btn btn-ghost text-xs">Pausar</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
