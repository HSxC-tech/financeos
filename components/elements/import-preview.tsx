import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, FileUp } from "lucide-react";
import { cn } from "./primitives";

const STEPS = ["Arquivo", "Revisão", "Confirmação"] as const;

export function ImportStepper({ current = 2 }: { current?: 1 | 2 | 3 }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Etapas da importação">
      {STEPS.map((label, index) => {
        const number = (index + 1) as 1 | 2 | 3;
        const done = number < current;
        const active = number === current;
        return (
          <li key={label} className="flex items-center gap-2">
            <span aria-current={active ? "step" : undefined} className={cn("flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums", done && "bg-emerald-600 text-white", active && "bg-neutral-900 text-white", !done && !active && "border border-neutral-300 text-neutral-400")}>
              {done ? <CheckCircle2 className="size-3.5" aria-hidden /> : number}
            </span>
            <span className={cn("text-[13px] font-medium", active ? "text-neutral-900" : "text-neutral-500")}>{label}</span>
            {number < 3 && <span aria-hidden className="h-px w-8 bg-neutral-200" />}
          </li>
        );
      })}
    </ol>
  );
}

export function ImportSummary({ total, categorized, needsReview }: { total: number; categorized: number; needsReview: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-[13px]">
      <span className="font-medium text-neutral-900"><strong className="tabular-nums">{total}</strong> transações nesta revisão</span>
      <span className="inline-flex items-center gap-1.5 text-emerald-700"><CheckCircle2 className="size-3.5" aria-hidden /><span className="tabular-nums font-medium">{categorized}</span> prontas para confirmação</span>
      <span className="inline-flex items-center gap-1.5 text-amber-700"><AlertCircle className="size-3.5" aria-hidden /><span className="tabular-nums font-medium">{needsReview}</span> precisam de revisão</span>
    </div>
  );
}

type PreviewRow = { id: string; date: string; name: string; category: string; cents: number; needsReview?: boolean };

/** A moldura não altera seleções, decisões ou categorias; as ações ficam no fluxo chamador. */
export function ImportPreview({ rows, children, className }: { rows?: PreviewRow[]; children?: ReactNode; className?: string }) {
  if (children) return <div className={cn("overflow-hidden rounded-lg border border-neutral-200 bg-white", className)}>{children}</div>;
  const visible = rows ?? [];
  return (
    <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-neutral-200 text-left text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400"><th className="w-10 px-3 py-2" aria-label="Selecionar" /><th className="px-3 py-2">Data</th><th className="px-3 py-2">Descrição</th><th className="px-3 py-2">Categoria</th><th className="px-3 py-2 text-right">Valor</th></tr></thead>
        <tbody className="divide-y divide-neutral-100">
          {visible.map((row) => <tr key={row.id} className={cn("transition-colors duration-150 hover:bg-neutral-50", row.needsReview && "bg-amber-50/50 hover:bg-amber-50")}><td className="px-3 py-2"><input type="checkbox" aria-label={`Incluir ${row.name}`} defaultChecked className="size-4 cursor-pointer accent-neutral-900" /></td><td className="px-3 py-2 tabular-nums text-neutral-500">{row.date}</td><td className="px-3 py-2 font-medium text-neutral-900">{row.name}{row.needsReview && <span className="ml-2 rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">revisar</span>}</td><td className="px-3 py-2 text-neutral-600">{row.category}</td><td className="px-3 py-2 text-right tabular-nums text-neutral-700">{new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(row.cents / 100)}</td></tr>)}
        </tbody>
      </table>
      {visible.length === 0 && <p className="px-4 py-8 text-center text-[13px] text-neutral-500">Nenhuma linha para revisar.</p>}
    </div>
  );
}

export function UploadDrop({ children }: { children: ReactNode }) {
  return <div className="grid place-items-center gap-2 rounded-lg border border-dashed border-neutral-300 bg-white px-6 py-8 text-center"><FileUp className="size-5 text-neutral-400" aria-hidden /><p className="text-sm font-medium text-neutral-900">Arraste o extrato CSV aqui</p><p className="text-xs text-neutral-500">ou clique para escolher o arquivo</p>{children}</div>;
}
