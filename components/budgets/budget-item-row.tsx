"use client";

import { useState, useTransition } from "react";
import { formatBRL } from "@/lib/finance/money";
import { Button, StatusPill } from "@/components/elements/primitives";
import { Check, AlertCircle } from "lucide-react";

export type BudgetItemData = {
  id: string;
  category: {
    id: string;
    name: string;
  };
  progress: {
    actual: number;
    planned: number;
    remaining?: number;
    overBudget?: boolean;
    utilization?: number;
    percentage?: number;
  };
};

type Props = {
  budget: BudgetItemData;
  month: string;
  onSaveAction: (formData: FormData) => Promise<{ success: boolean; error?: string; updatedLimit?: number }>;
  onRemoveAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
  onRemoved?: (id: string) => void;
};

export function BudgetItemRow({
  budget: initialBudget,
  month,
  onSaveAction,
  onRemoveAction,
  onRemoved,
}: Props) {
  const [budget, setBudget] = useState(initialBudget);
  const [isRemoved, setIsRemoved] = useState(false);

  const [isUpdating, startUpdating] = useTransition();
  const [isRemoving, startRemoving] = useTransition();

  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  if (isRemoved) return null;

  const handleUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const formData = new FormData(e.currentTarget);

    startUpdating(async () => {
      const result = await onSaveAction(formData);
      if (result.success && typeof result.updatedLimit === "number") {
        setBudget((prev) => ({
          ...prev,
          progress: {
            ...prev.progress,
            planned: result.updatedLimit!,
            percentage: result.updatedLimit! > 0 ? (prev.progress.actual / result.updatedLimit!) * 100 : 0,
          },
        }));
        setFeedback({ type: "success", message: "Atualizado" });
        setTimeout(() => setFeedback(null), 3000);
      } else {
        setFeedback({ type: "error", message: result.error || "Erro ao atualizar" });
      }
    });
  };

  const handleRemove = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!window.confirm(`Deseja realmente remover o orçamento da categoria "${budget.category.name}"?`)) return;
    const formData = new FormData(e.currentTarget);

    startRemoving(async () => {
      const result = await onRemoveAction(formData);
      if (result.success) {
        setIsRemoved(true);
        onRemoved?.(budget.id);
      } else {
        setFeedback({ type: "error", message: result.error || "Erro ao remover" });
      }
    });
  };

  const utilization = budget.progress.planned > 0 ? budget.progress.actual / budget.progress.planned : 0;
  const tone = utilization >= 1 ? "negative" : utilization >= 0.8 ? "warning" : "positive";

  return (
    <div className="grid gap-3 border-b border-neutral-100 py-3 md:grid-cols-[1fr_auto_auto] items-center">
      <div className="flex flex-col">
        <div className="flex items-center gap-2">
          <span className="font-medium text-neutral-900 text-sm">
            {budget.category.name}
          </span>
          <StatusPill tone={tone}>
            {Math.round(utilization * 100)}%
          </StatusPill>
        </div>
        <span className="text-[13px] text-neutral-500 tabular-nums mt-0.5">
          Gasto: <strong className="text-neutral-800">{formatBRL(budget.progress.actual)}</strong> de {formatBRL(budget.progress.planned)}
        </span>
        {feedback && (
          <span
            className={`flex items-center gap-1 text-xs mt-1 ${
              feedback.type === "success" ? "text-emerald-600" : "text-red-600"
            }`}
          >
            {feedback.type === "success" ? <Check className="size-3" /> : <AlertCircle className="size-3" />}
            {feedback.message}
          </span>
        )}
      </div>

      <form onSubmit={handleUpdate} className="flex items-center gap-2">
        <input name="categoryId" type="hidden" value={budget.category.id} />
        <input name="month" type="hidden" value={month} />
        <label className="sr-only" htmlFor={`budget-limit-${budget.id}`}>
          Novo limite para {budget.category.name}
        </label>
        <input
          className="h-9 w-32 rounded-md border border-neutral-300 bg-white px-3 text-sm tabular-nums text-neutral-900 focus:border-neutral-900 focus:outline-none"
          id={`budget-limit-${budget.id}`}
          name="limit"
          type="number"
          min="0.01"
          step="0.01"
          defaultValue={budget.progress.planned}
          disabled={isUpdating || isRemoving}
          required
        />
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          loading={isUpdating}
          disabled={isUpdating || isRemoving}
        >
          {isUpdating ? "Atualizando..." : "Atualizar"}
        </Button>
      </form>

      <form onSubmit={handleRemove}>
        <input type="hidden" name="budgetId" value={budget.id} />
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          loading={isRemoving}
          disabled={isUpdating || isRemoving}
          className="text-red-700 hover:bg-red-50 hover:text-red-800"
        >
          {isRemoving ? "Removendo..." : "Remover"}
        </Button>
      </form>
    </div>
  );
}
