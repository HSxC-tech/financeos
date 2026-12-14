"use client";

import { useState, useTransition } from "react";
import { AccountType } from "@prisma/client";
import { accountTypeLabel } from "@/lib/content/pt-BR/finance";
import { Button } from "@/components/elements/primitives";
import { AlertCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";

type HouseholdItem = {
  householdId: string;
  household: { name: string };
};

type Props = {
  userHouseholds: HouseholdItem[];
  onCreateAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
};

export function CreateAccountForm({ userHouseholds, onCreateAction }: Props) {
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
        setFeedback({ type: "success", message: "Conta criada com sucesso." });
        startTransition(() => {
          router.refresh();
        });
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({ type: "error", message: result.error || "Dados inválidos. Revise os campos da conta." });
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="card grid gap-4 md:grid-cols-6">
      <div className="md:col-span-2">
        <label className="text-sm font-bold" htmlFor="account-name">Nome</label>
        <input className="input" id="account-name" name="name" maxLength={80} required disabled={isPending} />
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="account-type">Tipo</label>
        <select className="input" id="account-type" name="type" defaultValue={AccountType.CHECKING} disabled={isPending}>
          {Object.values(AccountType).map((type) => <option key={type} value={type}>{accountTypeLabel(type)}</option>)}
        </select>
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="account-visibility">Visibilidade</label>
        <select className="input" id="account-visibility" name="visibility" defaultValue="PRIVATE" disabled={isPending}>
          <option value="PRIVATE">Privada</option>
          <option value="HOUSEHOLD">Compartilhada (Família)</option>
        </select>
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="account-currency">Moeda</label>
        <input className="input" id="account-currency" name="currency" defaultValue="BRL" maxLength={3} required disabled={isPending} />
      </div>
      <div>
        <label className="text-sm font-bold" htmlFor="account-initial-balance">Saldo inicial</label>
        <input className="input" id="account-initial-balance" name="initialBalance" type="number" step="0.01" defaultValue="0" required disabled={isPending} />
      </div>
      {userHouseholds.length > 0 && (
        <div className="md:col-span-6">
          <label className="text-sm font-bold" htmlFor="account-household">Família</label>
          <select className="input" id="account-household" name="householdId" disabled={isPending}>
            <option value="">Selecione uma família (opcional)</option>
            {userHouseholds.map((item) => (
              <option key={item.householdId} value={item.householdId}>{item.household.name}</option>
            ))}
          </select>
        </div>
      )}
      <div className="md:col-span-6 flex items-center justify-between">
        {feedback ? (
          <div role="status" aria-live="polite" className={`flex items-center gap-1.5 text-sm ${feedback.type === "success" ? "text-emerald-600" : "text-red-600"}`}>
            {feedback.type === "success" ? <Check className="size-4" /> : <AlertCircle className="size-4" />}
            {feedback.message}
          </div>
        ) : <span />}
        <Button type="submit" loading={isPending} disabled={isPending}>
          {isPending ? "Criando conta..." : "Criar conta"}
        </Button>
      </div>
    </form>
  );
}
