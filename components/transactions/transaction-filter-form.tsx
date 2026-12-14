"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { TransactionType, TransactionStatus } from "@prisma/client";
import { transactionTypeLabel } from "@/lib/content/pt-BR/finance";
import { Button, Field, Input, Select } from "@/components/elements/primitives";

type Option = { id: string; name: string; kind?: string | null };

type Props = {
  accountsQuery: string;
  preset: string;
  from?: string;
  to?: string;
  categoryId?: string;
  type?: string;
  status?: string;
  search?: string;
  categories: Option[];
};

export function TransactionFilterForm({
  accountsQuery,
  preset,
  from = "",
  to = "",
  categoryId = "",
  type = "",
  status = "",
  search = "",
  categories,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const params = new URLSearchParams();

    if (accountsQuery) params.set("accounts", accountsQuery);

    const period = String(formData.get("period") || "");
    const fromVal = String(formData.get("from") || "");
    const toVal = String(formData.get("to") || "");
    const cat = String(formData.get("category") || "");
    const typeVal = String(formData.get("type") || "");
    const statusVal = String(formData.get("status") || "");
    const q = String(formData.get("q") || "").trim();

    if (period) params.set("period", period);
    if (fromVal) params.set("from", fromVal);
    if (toVal) params.set("to", toVal);
    if (cat) params.set("category", cat);
    if (typeVal) params.set("type", typeVal);
    if (statusVal) params.set("status", statusVal);
    if (q) params.set("q", q);

    startTransition(() => {
      router.push(`/transactions?${params.toString()}`, { scroll: false });
    });
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 rounded-lg border border-neutral-200 bg-white p-4 md:grid-cols-6">
      <input type="hidden" name="accounts" value={accountsQuery} />
      <div>
        <Field label="Período">
          <Select id="filter-period" name="period" defaultValue={preset}>
            <option value="today">Hoje</option>
            <option value="week">Esta semana</option>
            <option value="month">Este mês</option>
            <option value="prev_month">Mês anterior</option>
            <option value="quarter">Este trimestre</option>
            <option value="half">Este semestre</option>
            <option value="year">Este ano</option>
            <option value="custom">Intervalo personalizado</option>
          </Select>
        </Field>
      </div>
      <div>
        <Field label="De">
          <Input id="filter-from" name="from" type="date" defaultValue={from} className="tabular-nums" />
        </Field>
      </div>
      <div>
        <Field label="Até">
          <Input id="filter-to" name="to" type="date" defaultValue={to} className="tabular-nums" />
        </Field>
      </div>
      <div>
        <Field label="Categoria">
          <Select id="filter-category" name="category" defaultValue={categoryId}>
            <option value="">Todas</option>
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
      <div>
        <Field label="Tipo">
          <Select id="filter-type" name="type" defaultValue={type}>
            <option value="">Todos</option>
            {Object.values(TransactionType).map((item) => (
              <option key={item} value={item}>{transactionTypeLabel(item)}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div>
        <Field label="Status">
          <Select id="filter-status" name="status" defaultValue={status}>
            <option value="">Todos</option>
            {Object.values(TransactionStatus).map((item) => (
              <option key={item} value={item}>
                {item === TransactionStatus.CONFIRMED
                  ? "Confirmada"
                  : item === TransactionStatus.PENDING
                  ? "Pendente"
                  : item === TransactionStatus.NEEDS_REVIEW
                  ? "Revisar"
                  : item === TransactionStatus.IGNORED
                  ? "Ignorada"
                  : "Excluída"}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="md:col-span-5">
        <Field label="Buscar">
          <Input id="filter-search" name="q" defaultValue={search} placeholder="Descrição ou estabelecimento" />
        </Field>
      </div>
      <div className="flex items-end">
        <Button type="submit" variant="secondary" className="w-full" loading={isPending} disabled={isPending}>
          {isPending ? "Filtrando..." : "Filtrar"}
        </Button>
      </div>
    </form>
  );
}
