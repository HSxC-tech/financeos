"use client";

import { useState, useTransition } from "react";
import { Button, Field, Input, Select } from "@/components/elements/primitives";
import { AlertCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";

type CategoryOption = { id: string; name: string };

type Props = {
  categories: CategoryOption[];
  month: string;
  onSaveAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
};

export function CreateBudgetForm({ categories, month, onSaveAction }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await onSaveAction(formData);
      if (result.success) {
        setFeedback({ type: "success", message: "Orçamento salvo com sucesso." });
        startTransition(() => {
          router.refresh();
        });
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({ type: "error", message: result.error || "Não foi possível salvar o orçamento." });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-4 md:grid-cols-4">
      <div>
        <Field label="Categoria">
          <Select id="budget-category" name="categoryId" disabled={isPending || !categories.length}>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div>
        <Field label="Mês">
          <Input id="budget-month" name="month" type="month" defaultValue={month} required disabled={isPending} className="tabular-nums" />
        </Field>
      </div>
      <div>
        <Field label="Limite">
          <Input id="budget-limit" name="limit" type="number" min="0.01" step="0.01" required disabled={isPending} className="tabular-nums" />
        </Field>
      </div>
      <div className="flex flex-col justify-end">
        {feedback && (
          <span className={`text-xs mb-1.5 ${feedback.type === "success" ? "text-emerald-600" : "text-red-600"}`}>
            {feedback.type === "success" ? <Check className="inline size-3 mr-1" /> : <AlertCircle className="inline size-3 mr-1" />}
            {feedback.message}
          </span>
        )}
        <Button
          type="submit"
          className="w-full"
          loading={isPending}
          disabled={isPending || !categories.length}
        >
          {isPending ? "Salvando..." : "Salvar orçamento"}
        </Button>
      </div>
    </form>
  );
}
