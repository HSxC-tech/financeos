"use client";

import { useState, useTransition } from "react";
import { Button, Field, Input } from "@/components/elements/primitives";
import { AlertCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";

type Props = {
  onCreateAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
};

export function CreateGoalForm({ onCreateAction }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await onCreateAction(formData);
      if (result.success) {
        form.reset();
        setFeedback({ type: "success", message: "Meta criada com sucesso." });
        startTransition(() => {
          router.refresh();
        });
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({ type: "error", message: result.error || "Não foi possível criar a meta." });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-4 md:grid-cols-4 items-end">
      <div>
        <Field label="Nome da meta">
          <Input id="goal-name" name="name" placeholder="Ex: Reserva de emergência" required disabled={isPending} />
        </Field>
      </div>
      <div>
        <Field label="Valor alvo">
          <Input id="goal-target" name="targetAmount" type="number" min="0.01" step="0.01" placeholder="0,00" required disabled={isPending} className="tabular-nums" />
        </Field>
      </div>
      <div>
        <Field label="Prazo (opcional)">
          <Input id="goal-target-date" name="targetDate" type="date" aria-label="Prazo opcional" disabled={isPending} className="tabular-nums" />
        </Field>
      </div>
      <div className="flex flex-col">
        {feedback && (
          <span className={`text-xs mb-1.5 ${feedback.type === "success" ? "text-emerald-600" : "text-red-600"}`}>
            {feedback.type === "success" ? <Check className="inline size-3 mr-1" /> : <AlertCircle className="inline size-3 mr-1" />}
            {feedback.message}
          </span>
        )}
        <Button type="submit" loading={isPending} disabled={isPending} className="w-full">
          {isPending ? "Criando meta..." : "Criar meta"}
        </Button>
      </div>
    </form>
  );
}
