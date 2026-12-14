import React from "react";

export function CommitmentSummary({
  commitments,
}: {
  commitments: { id: string; name: string; amount: string; nextDate: string }[];
}) {
  if (!commitments || commitments.length === 0) return null;

  return (
    <div className="card grid gap-3" aria-labelledby="commitments-summary-heading">
      <h2 className="text-lg font-bold text-slate-900" id="commitments-summary-heading">Compromissos Próximos</h2>
      <div className="grid gap-2">
        {commitments.map((c) => (
          <div key={c.id} className="flex justify-between items-center p-2 rounded-lg bg-slate-100 text-sm">
            <div>
              <p className="font-semibold text-slate-900">{c.name}</p>
              <p className="text-xs text-slate-500">Vencimento: {c.nextDate}</p>
            </div>
            <span className="font-bold text-slate-900">R$ {c.amount}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
