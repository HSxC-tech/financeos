"use client";

import { useState, useTransition } from "react";
import { Button, Field, Input, Select } from "@/components/elements/primitives";
import { AlertCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";

type Option = { id: string; name: string; isActive: boolean };

type Props = {
  accounts: Option[];
  today: string;
  onCreateTransferAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
};

export function CreateTransferForm({
  accounts,
  today,
  onCreateTransferAction,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const activeAccounts = accounts.filter((a) => a.isActive);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await onCreateTransferAction(formData);
      if (result.success) {
        form.reset();
        setFeedback({ type: "success", message: "Transferência realizada com sucesso." });
        startTransition(() => {
          router.refresh();
        });
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({ type: "error", message: result.error || "Não foi possível realizar a transferência." });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-5 md:grid-cols-5">
      <div className="md:col-span-5">
        <h2 className="text-lg font-black">Transferir entre contas</h2>
        <p className="text-sm text-slate-500">Cria duas movimentações vinculadas no mesmo instante.</p>
      </div>
      <div>
        <Field label="Conta de origem">
          <Select name="sourceAccountId" required disabled={isPending || activeAccounts.length < 2}>
            {activeAccounts.map((account) => (
              <option key={account.id} value={account.id}>{account.name}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div>
        <Field label="Conta de destino">
          <Select name="destinationAccountId" required disabled={isPending || activeAccounts.length < 2}>
            {activeAccounts.map((account) => (
              <option key={account.id} value={account.id}>{account.name}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div>
        <Field label="Valor">
          <Input name="amount" type="number" min="0.01" step="0.01" required className="tabular-nums" disabled={isPending} />
        </Field>
      </div>
      <div>
        <Field label="Data">
          <Input name="date" type="date" defaultValue={today} required disabled={isPending} />
        </Field>
      </div>
      <div>
        <Field label="Descrição">
          <Input name="description" required disabled={isPending} />
        </Field>
      </div>
      <div className="md:col-span-5 flex items-center justify-between">
        {feedback ? (
          <div className={`flex items-center gap-1.5 text-sm ${feedback.type === "success" ? "text-emerald-600" : "text-red-600"}`}>
            {feedback.type === "success" ? <Check className="size-4" /> : <AlertCircle className="size-4" />}
            {feedback.message}
          </div>
        ) : <span />}
        <Button type="submit" loading={isPending} disabled={isPending || activeAccounts.length < 2}>
          {isPending ? "Transferindo..." : "Transferir"}
        </Button>
      </div>
    </form>
  );
}
