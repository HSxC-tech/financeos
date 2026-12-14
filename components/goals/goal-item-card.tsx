"use client";

import { useState, useTransition } from "react";
import { formatBRL } from "@/lib/finance/money";
import { Button, Field, Input, Select, StatusPill } from "@/components/elements/primitives";
import { Check, AlertCircle } from "lucide-react";

export type GoalItemData = {
  id: string;
  name: string;
  targetAmount: unknown;
  targetDate: Date | null;
  progress: {
    currentAmount?: number;
    displayedAmount: number;
    progress?: number;
    percentage?: number;
  };
};

type AccountOption = { id: string; name: string };

type Props = {
  goal: GoalItemData;
  accounts: AccountOption[];
  today: string;
  onContributeAction: (formData: FormData) => Promise<{ success: boolean; error?: string; updatedDisplayedAmount?: number }>;
};

export function GoalItemCard({ goal: initialGoal, accounts, today, onContributeAction }: Props) {
  const [goal, setGoal] = useState(initialGoal);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const handleContribute = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const form = e.currentTarget;
    const formData = new FormData(form);
    const amountVal = Number(formData.get("amount"));

    startTransition(async () => {
      const result = await onContributeAction(formData);
      if (result.success) {
        const nextAmount = (goal.progress.displayedAmount || 0) + (amountVal || 0);
        const target = Number(goal.targetAmount) || 1;
        setGoal((prev) => ({
          ...prev,
          progress: {
            displayedAmount: typeof result.updatedDisplayedAmount === "number" ? result.updatedDisplayedAmount : nextAmount,
            percentage: (nextAmount / target) * 100,
          },
        }));
        const amountInput = form.querySelector('input[name="amount"]') as HTMLInputElement | null;
        if (amountInput) amountInput.value = "";
        setFeedback({ type: "success", message: "Aporte adicionado" });
        setTimeout(() => setFeedback(null), 3000);
      } else {
        setFeedback({ type: "error", message: result.error || "Não foi possível adicionar o aporte." });
      }
    });
  };

  const targetAmountNum = Number(goal.targetAmount);
  const percentage = Math.min(100, Math.max(0, goal.progress.percentage ?? goal.progress.progress ?? (targetAmountNum > 0 ? (goal.progress.displayedAmount / targetAmountNum) * 100 : 0)));

  return (
    <article className="grid gap-3 rounded-lg border border-neutral-200 bg-white p-5" key={goal.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base font-semibold text-neutral-900">{goal.name}</h2>
          <StatusPill tone={percentage >= 100 ? "positive" : "neutral"}>
            {Math.round(percentage)}%
          </StatusPill>
        </div>
        {feedback && (
          <span
            className={`flex items-center gap-1 text-xs ${
              feedback.type === "success" ? "text-emerald-600" : "text-red-600"
            }`}
          >
            {feedback.type === "success" ? <Check className="size-3.5" /> : <AlertCircle className="size-3.5" />}
            {feedback.message}
          </span>
        )}
      </div>

      <p className="text-[13px] text-neutral-600 tabular-nums">
        <strong className="text-neutral-900 font-semibold">{formatBRL(goal.progress.displayedAmount)}</strong> de {formatBRL(targetAmountNum)}
        {goal.targetDate
          ? ` · prazo ${new Date(goal.targetDate).toLocaleDateString("pt-BR")}`
          : ""}
      </p>

      {/* Barra de progresso */}
      <div className="w-full bg-neutral-100 rounded-full h-1.5 overflow-hidden">
        <div
          className="bg-emerald-600 h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <form onSubmit={handleContribute} className="mt-2 grid gap-3 md:grid-cols-4 items-end pt-3 border-t border-neutral-100">
        <input type="hidden" name="goalId" value={goal.id} />
        <div>
          <Field label="Conta">
            <Select id={`goal-account-${goal.id}`} name="accountId" disabled={isPending}>
              <option value="">Sem conta</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div>
          <Field label="Valor">
            <Input
              id={`goal-amount-${goal.id}`}
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              required
              placeholder="0,00"
              disabled={isPending}
              className="tabular-nums"
            />
          </Field>
        </div>
        <div>
          <Field label="Data">
            <Input
              id={`goal-date-${goal.id}`}
              name="date"
              type="date"
              defaultValue={today}
              disabled={isPending}
              className="tabular-nums"
            />
          </Field>
        </div>
        <div>
          <Button type="submit" variant="secondary" size="sm" loading={isPending} disabled={isPending} className="w-full">
            {isPending ? "Adicionando..." : "Adicionar aporte"}
          </Button>
        </div>
      </form>
    </article>
  );
}
