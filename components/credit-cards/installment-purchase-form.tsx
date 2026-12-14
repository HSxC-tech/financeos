"use client";

import React, { useState, useTransition } from "react";
import { AlertCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";

export function InstallmentPurchaseForm({
  cards,
  onCreatePurchaseAction,
}: {
  cards: { id: string; name: string }[];
  onCreatePurchaseAction?: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!onCreatePurchaseAction) return;

    setFeedback(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await onCreatePurchaseAction(formData);
      if (result.success) {
        form.reset();
        setFeedback({ type: "success", message: "Compra parcelada registrada com sucesso." });
        startTransition(() => {
          router.refresh();
        });
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({ type: "error", message: result.error || "Não foi possível registrar a compra." });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="card grid gap-4 md:grid-cols-4" aria-labelledby="installment-purchase-heading">
      <h2 className="md:col-span-4 text-lg font-bold" id="installment-purchase-heading">Lançar Compra em Cartão de Crédito</h2>
      <div>
        <label className="text-sm font-bold" htmlFor="card-account">Cartão de Crédito</label>
        <select className="input" id="card-account" name="accountId" required defaultValue="" disabled={isPending}>
          <option value="" disabled>Selecione um cartão...</option>
          {cards.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="purchase-description">Descrição</label>
        <input className="input" id="purchase-description" name="description" required maxLength={100} placeholder="Ex: Notebook" disabled={isPending} />
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="purchase-amount">Valor Total (R$)</label>
        <input className="input" id="purchase-amount" name="amount" type="number" step="0.01" min="0.01" required placeholder="100,00" disabled={isPending} />
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="purchase-installments">Parcelas</label>
        <input className="input" id="purchase-installments" name="installments" type="number" min="1" max="48" defaultValue="1" required disabled={isPending} />
      </div>
      <div className="md:col-span-4 flex items-center justify-between">
        {feedback ? (
          <div role="status" aria-live="polite" className={`flex items-center gap-1.5 text-sm ${feedback.type === "success" ? "text-emerald-600" : "text-red-600"}`}>
            {feedback.type === "success" ? <Check className="size-4" /> : <AlertCircle className="size-4" />}
            {feedback.message}
          </div>
        ) : <span />}
        <button type="submit" className="btn btn-primary" disabled={isPending}>
          {isPending ? "Registrando..." : "Registrar Compra"}
        </button>
      </div>
    </form>
  );
}
