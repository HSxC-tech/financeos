"use client";

import { useState, useTransition } from "react";
import { CategoryKind } from "@prisma/client";
import { categoryKindLabel } from "@/lib/content/pt-BR/finance";
import { CategoryColorField } from "@/components/categories/category-color-field";
import { Button } from "@/components/elements/primitives";
import { AlertCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";

type Props = {
  onCreateAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
};

export function CreateCategoryForm({ onCreateAction }: Props) {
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
        setFeedback({ type: "success", message: "Categoria criada com sucesso." });
        startTransition(() => {
          router.refresh();
        });
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({ type: "error", message: result.error || "Dados inválidos. Revise os campos da categoria." });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="card grid gap-4 md:grid-cols-4">
      <div>
        <label className="text-sm font-bold" htmlFor="category-name">Nome</label>
        <input className="input" id="category-name" name="name" maxLength={80} required disabled={isPending} />
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="category-kind">Tipo</label>
        <select className="input" id="category-kind" name="kind" defaultValue={CategoryKind.EXPENSE} disabled={isPending}>
          {Object.values(CategoryKind).map((kind) => <option key={kind} value={kind}>{categoryKindLabel(kind)}</option>)}
        </select>
      </div>
      <CategoryColorField name="color" />
      <div>
        <label className="text-sm font-bold" htmlFor="category-icon">Ícone (opcional)</label>
        <input className="input" id="category-icon" name="icon" maxLength={40} disabled={isPending} />
      </div>
      <div className="md:col-span-4 flex items-center justify-between">
        {feedback ? (
          <div role="status" aria-live="polite" className={`flex items-center gap-1.5 text-sm ${feedback.type === "success" ? "text-emerald-600" : "text-red-600"}`}>
            {feedback.type === "success" ? <Check className="size-4" /> : <AlertCircle className="size-4" />}
            {feedback.message}
          </div>
        ) : <span />}
        <Button type="submit" loading={isPending} disabled={isPending}>
          {isPending ? "Criando categoria..." : "Criar categoria"}
        </Button>
      </div>
    </form>
  );
}
