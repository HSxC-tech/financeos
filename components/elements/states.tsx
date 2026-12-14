import type { ReactNode } from "react";
import { ArrowDownToLine, CircleAlert, Plus } from "lucide-react";
import { Button } from "./primitives";

/* --------------------------------- EmptyState -------------------------------- */
/* Vazio útil: explica o contexto e oferece as duas ações possíveis. */

export function EmptyState({
  title = "Nenhuma transação em agosto.",
  primary = "Importar extrato",
  secondary = "Adicionar transação",
}: {
  title?: string;
  primary?: string;
  secondary?: string;
}) {
  return (
    <div className="grid place-items-center gap-4 rounded-lg border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
      <p className="text-sm font-medium text-neutral-700">{title}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button size="sm">
          <ArrowDownToLine className="size-4" aria-hidden />
          {primary}
        </Button>
        <span className="text-xs text-neutral-400">ou</span>
        <Button size="sm" variant="secondary">
          <Plus className="size-4" aria-hidden />
          {secondary}
        </Button>
      </div>
    </div>
  );
}

/* --------------------------------- ErrorState -------------------------------- */

export function ErrorState({ message = "Não foi possível carregar os dados." }: { message?: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
      <CircleAlert className="size-4 shrink-0 text-red-600" aria-hidden />
      <p className="text-[13px] font-medium text-red-700">{message}</p>
      <Button size="sm" variant="ghost" className="ml-auto text-red-700 hover:bg-red-100 hover:text-red-800">
        Tentar novamente
      </Button>
    </div>
  );
}

/* ---------------------------------- Skeleton --------------------------------- */

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid gap-2" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white px-3 py-3">
          <span className="size-2 animate-pulse rounded-full bg-neutral-200" />
          <span
            className="h-3 animate-pulse rounded bg-neutral-200"
            style={{ width: `${[45, 60, 35, 52][i % 4]}%` }}
          />
          <span className="ml-auto h-3 w-20 animate-pulse rounded bg-neutral-200" />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------- ConfirmDialog ------------------------------- */
/* Renderizado inline como espécime; em uso real vira modal. */

export function ConfirmDialog({
  title = "Excluir transação?",
  body = "Essa ação não pode ser desfeita. A transação sairá do histórico e dos relatórios.",
  confirmLabel = "Excluir",
}: {
  title?: string;
  body?: string;
  confirmLabel?: string;
}) {
  return (
    <div
      role="alertdialog"
      aria-label={title}
      className="grid max-w-sm gap-3 rounded-lg border border-neutral-200 bg-white p-5 shadow-lg shadow-neutral-900/5"
    >
      <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
      <p className="text-[13px] leading-5 text-neutral-500">{body}</p>
      <div className="flex justify-end gap-2 pt-1">
        <Button size="sm" variant="secondary">
          Cancelar
        </Button>
        <Button size="sm" variant="danger">
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}

/* --------------------------------- Demo frame -------------------------------- */
/* Moldura de espécime para mostrar estados de interação. */

export function InteractionFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-2">
      <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-400">
        {label}
      </span>
      {children}
    </div>
  );
}
