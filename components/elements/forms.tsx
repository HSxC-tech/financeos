"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { cn, Button, Field, Input, Select, CategoryDot } from "./primitives";

/* -------------------------------- ColorPicker ------------------------------- */
/* Paleta fixa + cor personalizada atrás de opção avançada (HEX escondido). */

export const CATEGORY_COLORS = [
  "#16a34a",
  "#84cc16",
  "#f59e0b",
  "#f97316",
  "#ef4444",
  "#ec4899",
  "#a855f7",
  "#6366f1",
  "#3b82f6",
  "#14b8a6",
] as const;

export function ColorPicker({ initial, onChange }: { initial?: string; onChange?: (color: string) => void }) {
  const [selected, setSelected] = useState<string>(initial ?? "");
  const [custom, setCustom] = useState(() => initial && !CATEGORY_COLORS.includes(initial as (typeof CATEGORY_COLORS)[number]) ? initial : "");
  const [showCustom, setShowCustom] = useState(false);

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor da categoria">
        {CATEGORY_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={selected === c}
            aria-label={`Cor ${c}`}
            onClick={() => {
              setSelected(c);
              onChange?.(c);
            }}
            className={cn(
              "flex size-6 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2",
              selected === c
                ? "ring-2 ring-neutral-900 ring-offset-2"
                : "hover:scale-110",
            )}
            style={{ backgroundColor: c }}
          >
            {selected === c && <Check className="size-3.5 text-white" aria-hidden />}
          </button>
        ))}
      </div>
      {!showCustom ? (
        <button
          type="button"
          onClick={() => setShowCustom(true)}
          className="inline-flex w-fit cursor-pointer items-center gap-1.5 text-[13px] font-medium text-neutral-600 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
        >
          <Plus className="size-3.5" aria-hidden />
          Cor personalizada
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <input
            aria-label="Cor personalizada"
            type="color"
            value={custom || "#64748b"}
            onChange={(e) => {
              setCustom(e.target.value);
              setSelected(e.target.value);
              onChange?.(e.target.value);
            }}
            className="h-8 w-12 cursor-pointer rounded-md border border-neutral-300 bg-white p-1"
          />
          <code className="text-xs tabular-nums text-neutral-500">
            {(custom || "#64748b").toUpperCase()}
          </code>
        </div>
      )}
    </div>
  );
}

/* ------------------------------- CategoryPicker ------------------------------ */

export type PickerCategory = { name: string; color: string };

export function CategoryPicker({
  categories,
  initial,
  onChange,
}: {
  categories: PickerCategory[];
  initial?: string;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = useState(initial ?? categories[0]?.name ?? "");
  const current = categories.find((c) => c.name === value);
  return (
    <div className="relative">
      <Select
        aria-label="Categoria"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          onChange?.(e.target.value);
        }}
      >
        {categories.map((c) => (
          <option key={c.name}>{c.name}</option>
        ))}
      </Select>
      {current && (
        <CategoryDot
          color={current.color}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
        />
      )}
    </div>
  );
}

/* ------------------------------- AccountPicker ------------------------------- */

export function AccountPicker({
  accounts,
  initial,
}: {
  accounts: string[];
  initial?: string;
}) {
  const [value, setValue] = useState(initial ?? accounts[0] ?? "");
  return (
    <Select aria-label="Conta" value={value} onChange={(e) => setValue(e.target.value)}>
      {accounts.map((a) => (
        <option key={a}>{a}</option>
      ))}
    </Select>
  );
}

/* ----------------------------- TransactionEditor ----------------------------- */
/* Formulário estático de exemplo: Tipo existe, mas não domina a interface. */

export function TransactionEditor({
  categories,
  accounts,
}: {
  categories: PickerCategory[];
  accounts: string[];
}) {
  const [showMore, setShowMore] = useState(false);
  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className="grid max-w-md gap-4 rounded-lg border border-neutral-200 bg-white p-5"
    >
      <h3 className="text-base font-semibold text-neutral-900">Editar transação</h3>
      <Field label="Nome">
        <Input defaultValue="Uber" />
      </Field>
      <Field label="Descrição">
        <Input defaultValue="Corrida para UnB" />
      </Field>
      <Field label="Categoria">
        <CategoryPicker categories={categories} initial="Transporte" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor">
          <Input defaultValue="R$ 24,90" inputMode="decimal" className="tabular-nums" />
        </Field>
        <Field label="Data">
          <Input defaultValue="12/08/2026" inputMode="numeric" className="tabular-nums" />
        </Field>
      </div>
      <Field label="Conta">
        <AccountPicker accounts={accounts} initial="Inter" />
      </Field>
      <button
        type="button"
        onClick={() => setShowMore((v) => !v)}
        className="w-fit cursor-pointer text-[13px] font-medium text-neutral-500 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-900"
      >
        {showMore ? "Menos opções" : "Mais opções"}
      </button>
      {showMore && (
        <Field label="Tipo">
          <Select defaultValue="Despesa">
            <option>Despesa</option>
            <option>Receita</option>
            <option>Transferência</option>
          </Select>
        </Field>
      )}
      <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
        <Button variant="secondary">Cancelar</Button>
        <Button>Salvar</Button>
      </div>
    </form>
  );
}

/* ------------------------------- CategoryEditor ------------------------------ */

export function CategoryEditor() {
  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className="grid max-w-md gap-4 rounded-lg border border-neutral-200 bg-white p-5"
    >
      <h3 className="text-base font-semibold text-neutral-900">Editar categoria</h3>
      <Field label="Nome">
        <Input defaultValue="Mercado" />
      </Field>
      <Field label="Cor">
        <ColorPicker initial="#16a34a" />
      </Field>
      <Field label="Descrição">
        <Input defaultValue="Compras de supermercado e itens de casa" />
      </Field>
      <div className="flex justify-end border-t border-neutral-100 pt-4">
        <Button>Salvar</Button>
      </div>
    </form>
  );
}
