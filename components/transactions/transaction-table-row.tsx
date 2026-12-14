"use client";

import { useState, useTransition } from "react";
import { CategorizationSource, Direction, TransactionType } from "@prisma/client";
import { transactionTypeLabel } from "@/lib/content/pt-BR/finance";
import { formatDateBR } from "@/lib/finance/dates";
import { CategoryDot, StatusPill } from "@/components/elements/primitives";
import { MoneyValue } from "@/components/elements/finance";
import { AlertCircle, Check, Trash2, X, Sparkles } from "lucide-react";

export type TransactionRowData = {
  id: string;
  date: Date;
  description: string;
  displayDescription?: string | null;
  history?: string | null;
  notes?: string | null;
  rawDescription?: string | null;
  rawHistory?: string | null;
  accountId: string;
  account: { id: string; name: string };
  categoryId?: string | null;
  category?: { id: string; name: string; color?: string | null } | null;
  type: TransactionType;
  direction: Direction;
  amount: unknown;
  categorizationSource?: CategorizationSource;
};

type Option = { id: string; name: string; color?: string | null; kind?: string | null };

type Props = {
  transaction: TransactionRowData;
  accounts: Option[];
  categories: Option[];
  onUpdateAction: (formData: FormData) => Promise<{ success: boolean; error?: string; updated?: Partial<TransactionRowData> }>;
  onDeleteAction: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
  onDeleted?: (id: string) => void;
};

export function TransactionTableRow({
  transaction: initialTransaction,
  accounts,
  categories,
  onUpdateAction,
  onDeleteAction,
  onDeleted,
}: Props) {
  const [transaction, setTransaction] = useState(initialTransaction);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);

  const [isUpdating, startUpdating] = useTransition();
  const [isDeleting, startDeleting] = useTransition();

  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  if (isDeleted) return null;

  const handleUpdate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const formData = new FormData(e.currentTarget);

    startUpdating(async () => {
      const result = await onUpdateAction(formData);
      if (result.success) {
        const desc = String(formData.get("description") || transaction.description);
        const amount = Number(formData.get("amount") || transaction.amount);
        const dateStr = String(formData.get("date") || "");
        const accId = String(formData.get("accountId") || transaction.accountId);
        const catId = String(formData.get("categoryId") || "") || null;
        const notes = String(formData.get("notes") || "") || null;
        const type = (String(formData.get("type") || transaction.type)) as TransactionType;
        const direction = (String(formData.get("direction") || transaction.direction)) as Direction;

        const matchedAccount = accounts.find((a) => a.id === accId) || transaction.account;
        const matchedCategory = categories.find((c) => c.id === catId) || null;

        setTransaction((prev) => ({
          ...prev,
          description: desc,
          displayDescription: desc,
          amount,
          date: dateStr ? new Date(`${dateStr}T12:00:00.000Z`) : prev.date,
          accountId: accId,
          account: matchedAccount,
          categoryId: catId,
          category: matchedCategory,
          notes,
          type,
          direction,
          categorizationSource: CategorizationSource.HUMAN,
          ...(result.updated || {}),
        }));

        setIsEditing(false);
        setFeedback({ type: "success", message: "Atualizada" });
        setTimeout(() => setFeedback(null), 3000);
      } else {
        setFeedback({ type: "error", message: result.error || "Erro ao atualizar transação." });
      }
    });
  };

  const handleDelete = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!window.confirm("Excluir esta transação?")) return;
    const formData = new FormData(e.currentTarget);

    startDeleting(async () => {
      const result = await onDeleteAction(formData);
      if (result.success) {
        setIsDeleted(true);
        onDeleted?.(transaction.id);
      } else {
        setFeedback({ type: "error", message: result.error || "Erro ao excluir transação." });
      }
    });
  };

  const isoDate = new Date(transaction.date).toISOString().slice(0, 10);
  const rawAmount = Number(transaction.amount);
  const signedCents = transaction.direction === "OUT" ? -Math.round(Math.abs(rawAmount) * 100) : Math.round(Math.abs(rawAmount) * 100);
  const categoryColor = transaction.category?.color || "#64748b";

  const getTone = (): "positive" | "negative" | "neutral" | "accent" => {
    if (transaction.type === TransactionType.TRANSFER) return "neutral";
    if (transaction.direction === "IN") return "positive";
    return "negative";
  };

  const editFormId = `edit-form-${transaction.id}`;
  const deleteFormId = `delete-form-${transaction.id}`;

  const expenseCategories = categories.filter((c) => !c.kind || c.kind === "EXPENSE");
  const incomeCategories = categories.filter((c) => c.kind === "INCOME");

  if (isEditing) {
    return (
      <tr className="border-b border-neutral-200 bg-neutral-50/90 transition-colors">
        <td className="py-2 pl-4 pr-2 align-middle">
          <form id={editFormId} onSubmit={handleUpdate} className="hidden">
            <input type="hidden" name="transactionId" value={transaction.id} />
            <input type="hidden" name="notes" value={transaction.notes || ""} />
            <input type="hidden" name="direction" value={transaction.direction} />
          </form>
          <form id={deleteFormId} onSubmit={handleDelete} className="hidden">
            <input type="hidden" name="transactionId" value={transaction.id} />
          </form>
          <input
            form={editFormId}
            name="date"
            type="date"
            defaultValue={isoDate}
            required
            disabled={isUpdating || isDeleting}
            className="h-8 w-28 rounded border border-neutral-300 bg-white px-2 text-xs tabular-nums text-neutral-900 focus:border-neutral-900 focus:outline-none"
          />
        </td>

        <td className="px-2 py-2 align-middle">
          <input
            form={editFormId}
            name="description"
            defaultValue={transaction.description}
            required
            disabled={isUpdating || isDeleting}
            className="h-8 w-full min-w-[140px] rounded border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-900 focus:border-neutral-900 focus:outline-none"
            placeholder="Descrição"
            aria-label="Descrição"
          />
        </td>

        <td className="px-2 py-2 align-middle">
          <select
            form={editFormId}
            name="accountId"
            defaultValue={transaction.accountId}
            required
            disabled={isUpdating || isDeleting}
            className="h-8 w-full min-w-[100px] cursor-pointer rounded border border-neutral-300 bg-white px-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
          >
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </td>

        <td className="px-2 py-2 align-middle">
          <select
            form={editFormId}
            name="categoryId"
            defaultValue={transaction.categoryId || ""}
            disabled={isUpdating || isDeleting}
            className="h-8 w-full min-w-[110px] cursor-pointer rounded border border-neutral-300 bg-white px-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
          >
            <option value="">Sem categoria</option>
            {expenseCategories.length > 0 && (
              <optgroup label="Despesas">
                {expenseCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </optgroup>
            )}
            {incomeCategories.length > 0 && (
              <optgroup label="Receitas">
                {incomeCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </td>

        <td className="px-2 py-2 align-middle">
          <select
            form={editFormId}
            name="type"
            defaultValue={transaction.type}
            disabled={isUpdating || isDeleting}
            className="h-8 rounded border border-neutral-300 bg-white px-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
          >
            {Object.values(TransactionType)
              .filter((item) => item !== TransactionType.TRANSFER)
              .map((item) => (
                <option key={item} value={item}>
                  {transactionTypeLabel(item)}
                </option>
              ))}
          </select>
        </td>

        <td className="px-2 py-2 text-right align-middle">
          <input
            form={editFormId}
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={Math.abs(rawAmount)}
            required
            disabled={isUpdating || isDeleting}
            className="h-8 w-24 rounded border border-neutral-300 bg-white px-2 text-right text-xs font-semibold tabular-nums text-neutral-900 focus:border-neutral-900 focus:outline-none"
          />
        </td>

        <td className="py-2 pl-2 pr-4 align-middle">
          <div className="flex items-center gap-1.5">
            <button
              form={editFormId}
              type="submit"
              disabled={isUpdating || isDeleting}
              className="inline-flex h-8 cursor-pointer items-center justify-center rounded bg-neutral-900 px-2.5 text-xs font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-50"
            >
              {isUpdating ? "Salvando..." : "Salvar"}
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              disabled={isUpdating || isDeleting}
              className="inline-flex h-8 cursor-pointer items-center justify-center rounded border border-neutral-300 bg-white px-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50"
              title="Cancelar"
            >
              <X className="size-3.5" aria-hidden />
            </button>
            <button
              form={deleteFormId}
              type="submit"
              disabled={isUpdating || isDeleting}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
              title="Excluir transação"
            >
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b border-neutral-100 transition-colors duration-150 hover:bg-neutral-50/70">
      <td className="py-3 pl-4 pr-3 text-[13px] tabular-nums text-neutral-600">
        {formatDateBR(new Date(transaction.date))}
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-2 font-medium text-neutral-900 text-sm">
          <span>{transaction.displayDescription || transaction.description}</span>
          {feedback && (
            <span
              className={`flex items-center gap-1 text-xs font-normal ${
                feedback.type === "success" ? "text-emerald-600" : "text-red-600"
              }`}
            >
              {feedback.type === "success" ? <Check className="size-3" /> : <AlertCircle className="size-3" />}
              {feedback.message}
            </span>
          )}
        </div>
        {transaction.history && <div className="text-xs text-neutral-500 mt-0.5">{transaction.history}</div>}
        {transaction.notes && <div className="text-xs text-neutral-500 mt-0.5">Observação: {transaction.notes}</div>}
        {(transaction.rawDescription || transaction.rawHistory) && (
          <details className="text-xs text-neutral-400 mt-1">
            <summary className="cursor-pointer hover:text-neutral-700">Ver dados originais do extrato</summary>
            {transaction.rawDescription && (
              <p className="mt-1 whitespace-pre-wrap text-neutral-600">
                <strong>Descrição original:</strong> {transaction.rawDescription}
              </p>
            )}
            {transaction.rawHistory && (
              <p className="mt-1 whitespace-pre-wrap text-neutral-600">
                <strong>Histórico original:</strong> {transaction.rawHistory}
              </p>
            )}
          </details>
        )}
      </td>
      <td className="px-3 py-3 text-[13px] text-neutral-700">{transaction.account.name}</td>
      <td className="px-3 py-3 text-[13px] text-neutral-700">
        {transaction.category ? (
          <div className="inline-flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-neutral-100 py-0.5 pl-1.5 pr-2 text-xs font-medium text-neutral-700">
              <CategoryDot color={categoryColor} />
              {transaction.category.name}
            </span>
            {transaction.categorizationSource === CategorizationSource.AI && (
              <span
                title="Sugerido automaticamente pela IA (você pode editar a qualquer momento)"
                className="inline-flex items-center gap-0.5 rounded-sm bg-purple-50 px-1 py-0.5 text-[10px] font-semibold text-purple-700 border border-purple-200/70"
              >
                <Sparkles className="size-2.5" /> IA
              </span>
            )}
          </div>
        ) : (
          <span className="text-neutral-400">—</span>
        )}
      </td>
      <td className="px-3 py-3">
        <StatusPill tone={getTone()}>{transactionTypeLabel(transaction.type)}</StatusPill>
      </td>
      <td className="px-3 py-3 text-right">
        <MoneyValue cents={signedCents} sign className="w-28" />
      </td>
      <td className="py-3 pl-3 pr-4 align-middle">
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="cursor-pointer text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:underline"
        >
          Editar
        </button>
      </td>
    </tr>
  );
}
