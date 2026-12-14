"use client";

import { useState, useTransition } from "react";
import { DebtMethod } from "@prisma/client";
import { Button, Field, Input, Select } from "@/components/elements/primitives";
import { AlertCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";

type Props = {
  onCreateAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
};

export function CreateDebtForm({ onCreateAction }: Props) {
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
        setFeedback({ type: "success", message: "Dívida/Financiamento cadastrado com sucesso." });
        startTransition(() => {
          router.refresh();
        });
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({ type: "error", message: result.error || "Não foi possível cadastrar a dívida." });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-5 md:grid-cols-6">
      <div className="md:col-span-6">
        <h2 className="text-lg font-black">Novo financiamento ou dívida</h2>
      </div>

      <div className="md:col-span-2">
        <Field label="Nome do contrato">
          <Input id="debt-name" name="name" placeholder="Ex.: Financiamento Carro" required disabled={isPending} />
        </Field>
      </div>

      <div className="md:col-span-2">
        <Field label="Credor / Banco">
          <Input id="debt-creditor" name="creditor" placeholder="Ex.: Banco Santander" required disabled={isPending} />
        </Field>
      </div>

      <div>
        <Field label="Valor financiado (R$)">
          <Input id="debt-amount" name="principalAmount" type="number" step="0.01" min="0.01" placeholder="0,00" required disabled={isPending} />
        </Field>
      </div>

      <div>
        <Field label="Data de início">
          <Input id="debt-start-date" name="startDate" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required disabled={isPending} />
        </Field>
      </div>

      <div className="md:col-span-2">
        <Field label="Sistema de amortização">
          <Select id="debt-method" name="method" defaultValue={DebtMethod.PRICE} disabled={isPending}>
            <option value={DebtMethod.PRICE}>Tabela Price (Parcelas fixas)</option>
            <option value={DebtMethod.SAC}>SAC (Parcelas decrescentes)</option>
            <option value={DebtMethod.MANUAL}>Manual</option>
          </Select>
        </Field>
      </div>

      <div className="md:col-span-2">
        <Field label="Taxa de juros mensal (% a.m.)">
          <Input id="debt-rate" name="monthlyInterestRate" type="number" step="0.01" min="0" placeholder="Ex.: 1.25" disabled={isPending} />
        </Field>
      </div>

      <div className="md:col-span-6 flex items-center justify-between">
        {feedback ? (
          <div role="status" aria-live="polite" className={`flex items-center gap-1.5 text-sm ${feedback.type === "success" ? "text-emerald-600" : "text-red-600"}`}>
            {feedback.type === "success" ? <Check className="size-4" /> : <AlertCircle className="size-4" />}
            {feedback.message}
          </div>
        ) : <span />}
        <Button type="submit" loading={isPending} disabled={isPending}>
          {isPending ? "Salvando..." : "Cadastrar dívida"}
        </Button>
      </div>
    </form>
  );
}
