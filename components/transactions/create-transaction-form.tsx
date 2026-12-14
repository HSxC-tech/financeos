"use client";

import { useState, useTransition } from "react";
import { Direction, TransactionType } from "@prisma/client";
import { directionLabel, transactionTypeLabel } from "@/lib/content/pt-BR/finance";
import { Button, Field, Input, Select } from "@/components/elements/primitives";
import { AlertCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";

type Option = { id: string; name: string; kind?: string | null };

type Props = {
  accounts: Option[];
  categories: Option[];
  today: string;
  onCreateAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
};

export function CreateTransactionForm({
  accounts,
  categories,
  today,
  onCreateAction,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [transactionKind, setTransactionKind] = useState<"EXPENSE" | "INCOME">("EXPENSE");

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await onCreateAction(formData);
      if (result.success) {
        form.reset();
        setTransactionKind("EXPENSE");
        setFeedback({ type: "success", message: "Transação criada com sucesso." });
        startTransition(() => {
          router.refresh();
        });
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({ type: "error", message: result.error || "Não foi possível criar a transação." });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-5 md:grid-cols-6">
      <div className="md:col-span-6">
        <h2 className="text-lg font-black">Nova transação</h2>
      </div>
      <div className="md:col-span-6 flex gap-2">
        <button
          type="button"
          onClick={() => setTransactionKind("EXPENSE")}
          className={`flex-1 py-2 px-3 text-xs sm:text-sm font-bold rounded-lg border transition cursor-pointer ${
            transactionKind === "EXPENSE"
              ? "bg-rose-50 text-rose-700 border-rose-300 ring-1 ring-rose-300"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          Despesa (Gastei)
        </button>
        <button
          type="button"
          onClick={() => setTransactionKind("INCOME")}
          className={`flex-1 py-2 px-3 text-xs sm:text-sm font-bold rounded-lg border transition cursor-pointer ${
            transactionKind === "INCOME"
              ? "bg-emerald-50 text-emerald-700 border-emerald-300 ring-1 ring-emerald-300"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          Receita (Recebi)
        </button>
        <input type="hidden" name="transactionKind" value={transactionKind} />
      </div>
      <div className="md:col-span-2">
        <Field label="Descrição">
          <Input id="transaction-description" name="description" placeholder="Ex.: PIX para iFood" required disabled={isPending} />
        </Field>
      </div>
      <div>
        <Field label="Valor">
          <Input id="transaction-amount" name="amount" type="number" step="0.01" placeholder="0,00" required className="tabular-nums" disabled={isPending} />
        </Field>
      </div>
      <div>
        <Field label="Data">
          <Input id="transaction-date" name="date" type="date" defaultValue={today} required disabled={isPending} />
        </Field>
      </div>
      <div>
        <Field label="Conta">
          <Select id="transaction-account" name="accountId" required disabled={isPending}>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>{account.name}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div>
        <Field label="Categoria">
          <Select id="transaction-category" name="categoryId" disabled={isPending}>
            <option value="">Sem categoria</option>
            {categories.some((c) => !c.kind || c.kind === "EXPENSE") && (
              <optgroup label="Despesas">
                {categories
                  .filter((c) => !c.kind || c.kind === "EXPENSE")
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </optgroup>
            )}
            {categories.some((c) => c.kind === "INCOME") && (
              <optgroup label="Receitas">
                {categories
                  .filter((c) => c.kind === "INCOME")
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </optgroup>
            )}
          </Select>
        </Field>
      </div>
      <div className="md:col-span-6">
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-neutral-700">Controles avançados</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <div>
              <Field label="Tipo explícito">
                <Select name="type" disabled={isPending}>
                  <option value="">Automático</option>
                  {Object.values(TransactionType).map((item) => (
                    <option key={item} value={item}>{transactionTypeLabel(item)}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <div>
              <Field label="Movimentação">
                <Select name="direction" disabled={isPending}>
                  <option value="">Automático</option>
                  {Object.values(Direction).map((item) => (
                    <option key={item} value={item}>{directionLabel(item)}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <div>
              <Field label="Observações">
                <Input name="notes" maxLength={1000} disabled={isPending} />
              </Field>
            </div>
          </div>
        </details>
      </div>
      <div className="md:col-span-6 flex items-center justify-between">
        {feedback ? (
          <div className={`flex items-center gap-1.5 text-sm ${feedback.type === "success" ? "text-emerald-600" : "text-red-600"}`}>
            {feedback.type === "success" ? <Check className="size-4" /> : <AlertCircle className="size-4" />}
            {feedback.message}
          </div>
        ) : <span />}
        <Button type="submit" loading={isPending} disabled={isPending}>
          {isPending ? "Adicionando..." : "Adicionar transação"}
        </Button>
      </div>
    </form>
  );
}
