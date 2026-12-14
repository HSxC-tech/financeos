"use client";

import { useState, useTransition } from "react";
import { AccountType } from "@prisma/client";
import { accountTypeLabel } from "@/lib/content/pt-BR/finance";
import { StatCard } from "@/components/elements/finance";
import { formatDateBR } from "@/lib/finance/dates";
import { Button } from "@/components/elements/primitives";
import { Check, AlertCircle } from "lucide-react";
import Link from "next/link";

const toCents = (value: number) => Math.round(value * 100);
const percentageChange = (opening: number, closing: number) =>
  opening === 0 ? undefined : ((closing - opening) / Math.abs(opening)) * 100;

export type AccountData = {
  id: string;
  name: string;
  type: AccountType;
  currency: string;
  isActive: boolean;
  visibility: string;
  household?: { name: string } | null;
  currentBalance: unknown;
};

type Props = {
  account: AccountData;
  closingBalance: number;
  openingBalance: number;
  lastActivityDate?: Date | null;
  onRenameAction: (formData: FormData) => Promise<{ success: boolean; error?: string; updatedName?: string }>;
  onArchiveAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
  onArchived?: (id: string) => void;
};

export function AccountItemCard({
  account: initialAccount,
  closingBalance,
  openingBalance,
  lastActivityDate,
  onRenameAction,
  onArchiveAction,
  onArchived,
}: Props) {
  const [account, setAccount] = useState(initialAccount);
  const [isArchived, setIsArchived] = useState(!initialAccount.isActive);

  const [isRenaming, startRenaming] = useTransition();
  const [isArchiving, startArchiving] = useTransition();

  const [renameFeedback, setRenameFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  if (isArchived) {
    return null;
  }

  const handleRename = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setRenameFeedback(null);
    const formData = new FormData(e.currentTarget);

    startRenaming(async () => {
      const result = await onRenameAction(formData);
      if (result.success && result.updatedName) {
        setAccount((prev) => ({ ...prev, name: result.updatedName! }));
        setRenameFeedback({ type: "success", message: "Conta renomeada com sucesso." });
        setTimeout(() => setRenameFeedback(null), 3000);
      } else {
        setRenameFeedback({ type: "error", message: result.error || "Erro ao renomear" });
      }
    });
  };

  const handleArchive = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startArchiving(async () => {
      const result = await onArchiveAction(formData);
      if (result.success) {
        setIsArchived(true);
        onArchived?.(account.id);
      } else {
        setRenameFeedback({ type: "error", message: result.error || "Erro ao arquivar" });
      }
    });
  };

  return (
    <article className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-5" key={account.id}>
      <div className="grid gap-1">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-neutral-900">{account.name}</h3>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              account.visibility === "HOUSEHOLD" ? "bg-purple-100 text-purple-800" : "bg-neutral-100 text-neutral-700"
            }`}
          >
            {account.visibility === "HOUSEHOLD"
              ? `Compartilhada ${account.household?.name ? `(${account.household.name})` : ""}`
              : "Privada"}
          </span>
        </div>
        <p className="text-sm text-neutral-500">
          {accountTypeLabel(account.type)} · {account.currency} · {account.isActive ? "Ativa" : "Arquivada"}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium">
          <Link className="text-neutral-900 underline underline-offset-4 hover:text-neutral-600" href={`/accounts/${account.id}`}>
            Ver dashboard
          </Link>
          <Link className="text-neutral-900 underline underline-offset-4 hover:text-neutral-600" href={`/transactions?accounts=${account.id}`}>
            Ver transações
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Saldo atual" cents={toCents(closingBalance)} tone="plain" />
        <StatCard
          label="Variação"
          cents={toCents(closingBalance - openingBalance)}
          delta={percentageChange(openingBalance, closingBalance)}
        />
        <div className="grid gap-1 rounded-lg border border-neutral-200 bg-white px-4 py-3">
          <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
            Última movimentação
          </span>
          <strong className="text-sm font-medium tabular-nums text-neutral-900">
            {lastActivityDate ? formatDateBR(lastActivityDate) : "Sem movimentações"}
          </strong>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 sm:justify-self-end items-center pt-2 border-t border-neutral-100">
        <form onSubmit={handleRename} className="flex items-center gap-2">
          <input name="accountId" type="hidden" value={account.id} />
          <label className="sr-only" htmlFor={`account-rename-${account.id}`}>
            Novo nome de {account.name}
          </label>
          <input
            className="h-8 rounded-md border border-neutral-300 bg-white px-2.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none min-w-0"
            id={`account-rename-${account.id}`}
            name="name"
            defaultValue={account.name}
            maxLength={80}
            required
            disabled={isRenaming}
          />
          <Button type="submit" size="sm" variant="secondary" loading={isRenaming} disabled={isRenaming}>
            {isRenaming ? "Renomeando..." : "Renomear"}
          </Button>
          {renameFeedback && (
            <span
              role="status"
              aria-live="polite"
              className={`flex items-center gap-1 text-xs whitespace-nowrap ${
                renameFeedback.type === "success" ? "text-emerald-600" : "text-red-600"
              }`}
            >
              {renameFeedback.type === "success" ? <Check className="size-3.5" /> : <AlertCircle className="size-3.5" />}
              {renameFeedback.message}
            </span>
          )}
        </form>

        <form onSubmit={handleArchive} className="flex justify-end">
          <input name="accountId" type="hidden" value={account.id} />
          <input name="archived" type="hidden" value="true" />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            loading={isArchiving}
            disabled={isArchiving}
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            {isArchiving ? "Arquivando..." : "Arquivar"}
          </Button>
        </form>
      </div>
    </article>
  );
}
