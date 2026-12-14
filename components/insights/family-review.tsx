import React from "react";
import Link from "next/link";
import { FamilyAction, FamilyActionKind } from "@/lib/application/insights/family-review-service";
import { StatusPill } from "@/components/elements/primitives";
import { formatBRL } from "@/lib/finance/money";

const actionKindLabels: Record<FamilyActionKind, { label: string; tone: "positive" | "negative" | "warning" | "accent" | "neutral" }> = {
  GROWTH: { label: "Variação", tone: "warning" },
  FINANCIAL_CHARGE: { label: "Encargo", tone: "negative" },
  NEGATIVE_FORECAST: { label: "Projeção", tone: "warning" },
  BUDGET_RISK: { label: "Orçamento", tone: "accent" },
};

export function FamilyReview({
  featuredActions,
  remainingActions,
}: {
  featuredActions: FamilyAction[];
  remainingActions: FamilyAction[];
}) {
  return (
    <div className="card grid gap-4" aria-labelledby="family-review-heading">
      <div className="flex items-center justify-between border-b pb-3">
        <h2 className="text-xl font-black text-slate-900" id="family-review-heading">Revisão Financeira Familiar</h2>
        <StatusPill tone="accent">Prioridade por Impacto</StatusPill>
      </div>

      {featuredActions.length === 0 ? (
        <p className="text-sm text-slate-500">Nenhuma ação crítica identificada no momento.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {featuredActions.map((action) => {
            const kindInfo = actionKindLabels[action.kind] || { label: action.kind, tone: "neutral" as const };
            return (
              <article key={action.id} className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col justify-between shadow-sm">
                <div>
                  <StatusPill tone={kindInfo.tone}>{kindInfo.label}</StatusPill>
                  <h3 className="font-bold text-slate-900 text-base mt-2">{action.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{action.explanation}</p>
                  <p className="text-sm font-black text-slate-900 mt-3">Impacto: {formatBRL(action.impactCents / 100)}</p>
                </div>
                <Link href={action.href} className="btn text-xs w-full mt-4 text-center block">
                  Verificar Origem
                </Link>
              </article>
            );
          })}
        </div>
      )}

      {remainingActions.length > 0 && (
        <div className="flex justify-end pt-2">
          <button type="button" className="btn-secondary text-xs">
            Ver todas ({remainingActions.length} adicionais)
          </button>
        </div>
      )}
    </div>
  );
}
